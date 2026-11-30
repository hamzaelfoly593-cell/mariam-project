import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  ArrowUpLeft,
  ImagePlus,
  LayoutGrid,
  List,
  ListOrdered,
  Lock,
  LogOut,
  Moon,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Tv,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutAdmin,
  verifyAdminAccess,
} from './firebase';
import {
  BLUEPRINT_LIMITS,
  GENDER_LABELS,
  GRADE_LEVELS,
  GradeLevel,
  isAlhamzaStudent,
  resolveStudentGender,
  STUDENT_GENDERS,
  StudentFormValues,
  StudentGender,
  StudentRecord,
} from './types/student';
import { StudentAvatar } from './components/StudentAvatar';
import { StudentModal } from './components/StudentModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { StudentFormModal } from './components/StudentFormModal';
import { ShowcaseCarousel } from './components/ShowcaseCarousel';
import { VisitorProtectionShield } from './components/VisitorProtectionShield';
import { SiteQrModal, SiteQrSection } from './components/SiteQrCode';

type SortOption = 'gender_boys_first' | 'code_asc' | 'grade_asc' | 'newest';
type ViewMode = 'grid' | 'carousel' | 'table';

const PAGE_SIZE = 24;
const DEFAULT_HERO_IMAGE = '/src/assets/images/hero_academy_cohort_1795284308629.jpg';
const HERO_PHOTO_MAX = 500000;

function isSafeHeroPhotoUrl(url?: string): boolean {
  if (!url) return false;
  if (url.length > HERO_PHOTO_MAX) return false;
  if (/^https:\/\/.+/i.test(url)) return true;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return true;
  return false;
}

async function compressHeroImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة.'));
      img.onload = () => {
        const maxWidth = 1280;
        const maxHeight = 900;
        const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر تجهيز معالج الصور.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.86;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 440000 && quality > 0.42) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > HERO_PHOTO_MAX) {
          reject(new Error('حجم الصورة كبير جداً بعد الضغط، يرجى اختيار صورة أصغر.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreStudents, setFirestoreStudents] = useState<StudentRecord[]>([]);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel | 'all'>('all');
  const [selectedGender, setSelectedGender] = useState<StudentGender | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('gender_boys_first');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllStudents, setShowAllStudents] = useState(false);

  const [activeStudent, setActiveStudent] = useState<StudentRecord | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [renumberingCodes, setRenumberingCodes] = useState(false);
  const [customHeroPhotoUrl, setCustomHeroPhotoUrl] = useState<string>('');
  const [savingHeroPhoto, setSavingHeroPhoto] = useState(false);
  const heroFileInputRef = useRef<HTMLInputElement | null>(null);
  const lastCodeSyncSignatureRef = useRef<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const [isAdmin, setIsAdmin] = useState(false);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    try {
      window.localStorage.setItem('theme', nextTheme);
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
  };

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const handleSystemChange = (e: MediaQueryListEvent) => {
      try {
        if (window.localStorage.getItem('theme')) return;
      } catch {
        // Ignore storage read errors
      }
      const nextTheme = e.matches ? 'dark' : 'light';
      setTheme(nextTheme);
      document.documentElement.classList.toggle('dark', e.matches);
    };
    media.addEventListener('change', handleSystemChange);
    return () => media.removeEventListener('change', handleSystemChange);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    let active = true;
    let authSeq = 0;

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      const seq = ++authSeq;
      setUser(currentUser);

      if (!currentUser) {
        if (!active) return;
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      void verifyAdminAccess(currentUser).then((authorized) => {
        if (!active || seq !== authSeq) return;
        setIsAdmin(authorized);
        setAuthReady(true);
      });
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;

    const studentsRef = collection(db, 'students');
    const q = isAdmin
      ? query(studentsRef)
      : query(studentsRef, where('visibility', '==', 'public'));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setFirestoreError(null);
        const docs: StudentRecord[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          return {
            id: String(data.id ?? snap.id),
            studentCode: String(data.studentCode ?? '#000'),
            fullName: String(data.fullName ?? ''),
            gradeLevel: (GRADE_LEVELS.includes(data.gradeLevel)
              ? data.gradeLevel
              : GRADE_LEVELS[0]) as GradeLevel,
            gender:
              data.gender === 'male' || data.gender === 'female' ? data.gender : undefined,
            avatarKey: data.avatarKey ?? 'monogram',
            photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
            visibility: data.visibility === 'archived' ? 'archived' : 'public',
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });
        setFirestoreStudents(docs);
        setStudentsLoaded(true);
      },
      (error) => {
        setStudentsLoaded(true);
        try {
          handleFirestoreError(error, OperationType.LIST, 'students');
        } catch (wrappedErr) {
          setFirestoreError(
            wrappedErr instanceof Error ? wrappedErr.message : 'تعذر مزامنة السجلات.'
          );
        }
      }
    );

    return () => unsub();
  }, [authReady, isAdmin]);

  // Listen to custom hero banner photo stored in /siteSettings/hero
  useEffect(() => {
    if (!authReady) return;
    const heroSettingRef = doc(db, 'siteSettings', 'hero');
    const unsub = onSnapshot(
      heroSettingRef,
      (snap) => {
        if (!snap.exists()) {
          setCustomHeroPhotoUrl('');
          return;
        }
        const raw = snap.data()?.heroPhotoDataUrl;
        if (typeof raw === 'string' && isSafeHeroPhotoUrl(raw)) {
          setCustomHeroPhotoUrl(raw);
        } else {
          setCustomHeroPhotoUrl('');
        }
      },
      () => {
        // Keep default hero image gracefully if unavailable
      }
    );
    return () => unsub();
  }, [authReady]);

  // Automatically permanently delete any leftover archived records from /students when admin opens app
  useEffect(() => {
    if (!isAdmin || !user || firestoreStudents.length === 0) return;

    const archivedDocs = firestoreStudents.filter((s) => s.visibility === 'archived');
    if (archivedDocs.length === 0) return;

    const purgeArchived = async () => {
      try {
        const chunk = archivedDocs.slice(0, 200);
        const batch = writeBatch(db);
        for (const student of chunk) {
          batch.delete(doc(db, 'students', student.id));
        }
        await batch.commit();
        showToast(
          `تم حذف ${chunk.length} ${chunk.length === 1 ? 'اسم مؤرشف' : 'أسماء مؤرشفة'} نهائياً من قاعدة البيانات.`
        );
      } catch (err) {
        console.error('Failed to purge archived students:', err);
      }
    };

    void purgeArchived();
  }, [isAdmin, user, firestoreStudents]);

  // Display ONLY real student records saved in Firestore (zero demo/placeholder names),
  // canonically ordered starting with Alhamza (#001), then remaining Boys, then Girls,
  // and sequentially renumbered from #001 to the very last student.
  const allStudents = useMemo(() => {
    const publicDocs = firestoreStudents.filter((remote) => remote.visibility === 'public');
    const ordered = [...publicDocs].sort((a, b) => {
      const aAlhamza = isAlhamzaStudent(a.fullName) ? 0 : 1;
      const bAlhamza = isAlhamzaStudent(b.fullName) ? 0 : 1;
      if (aAlhamza !== bAlhamza) return aAlhamza - bAlhamza;

      const aGenderRank = resolveStudentGender(a) === 'male' ? 0 : 1;
      const bGenderRank = resolveStudentGender(b) === 'male' ? 0 : 1;
      if (aGenderRank !== bGenderRank) return aGenderRank - bGenderRank;

      const codeDiff = a.studentCode.localeCompare(b.studentCode, undefined, { numeric: true });
      if (codeDiff !== 0) return codeDiff;
      const timeDiff = (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0);
      if (timeDiff !== 0) return timeDiff;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });

    return ordered.map((student, index) => ({
      ...student,
      studentCode: `#${String(index + 1).padStart(3, '0')}`,
    }));
  }, [firestoreStudents]);

  const rewriteAllStudentCodesInFirestore = async (manualTrigger = false) => {
    if (!isAdmin || !user || !studentsLoaded || allStudents.length === 0) return;

    const storedCodeById = new Map(
      firestoreStudents
        .filter((s) => s.visibility === 'public')
        .map((s) => [s.id, s.studentCode])
    );

    const mismatched = allStudents.filter(
      (student) => storedCodeById.get(student.id) !== student.studentCode
    );

    const lastCode = allStudents[allStudents.length - 1]?.studentCode ?? '#001';
    if (mismatched.length === 0) {
      if (manualTrigger) {
        showToast(`جميع الأرقام مرتبة بالفعل من #001 (الحمزه) حتى ${lastCode}.`);
      }
      return;
    }

    const signature = mismatched.map((s) => `${s.id}:${s.studentCode}`).join('|');
    if (!manualTrigger && lastCodeSyncSignatureRef.current === signature) return;
    lastCodeSyncSignatureRef.current = signature;

    setRenumberingCodes(true);
    try {
      for (let i = 0; i < mismatched.length; i += 200) {
        const chunk = mismatched.slice(i, i + 200);
        const batch = writeBatch(db);
        for (const student of chunk) {
          batch.update(doc(db, 'students', student.id), {
            studentCode: student.studentCode,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      showToast(
        `تمت إعادة كتابة الأرقام تلقائياً من #001 (الحمزه) حتى ${lastCode}.`
      );
    } catch {
      // Fallback per-document update in case an older record has legacy schema fields
      let updatedCount = 0;
      for (const student of mismatched) {
        const ref = doc(db, 'students', student.id);
        try {
          await updateDoc(ref, {
            studentCode: student.studentCode,
            updatedAt: serverTimestamp(),
          });
          updatedCount += 1;
        } catch (docErr) {
          const code = (docErr as { code?: string })?.code ?? '';
          if (code === 'permission-denied') {
            try {
              await deleteDoc(ref);
              await setDoc(ref, {
                id: student.id,
                studentCode: student.studentCode,
                fullName: student.fullName,
                gradeLevel: student.gradeLevel,
                gender: resolveStudentGender(student),
                avatarKey: student.avatarKey,
                photoDataUrl: student.photoDataUrl ?? '',
                visibility: 'public',
                createdBy: user.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              updatedCount += 1;
            } catch (replaceErr) {
              console.error('Failed to migrate legacy student code:', replaceErr);
            }
          }
        }
      }
      if (updatedCount > 0) {
        showToast(
          `تمت إعادة كتابة الأرقام تلقائياً من #001 (الحمزه) حتى ${lastCode}.`
        );
      }
    } finally {
      setRenumberingCodes(false);
    }
  };

  // Automatically persist sequential student numbers (#001 Alhamza .. #N) to Firestore when admin is active
  useEffect(() => {
    void rewriteAllStudentCodesInFirestore(false);
  }, [isAdmin, user, studentsLoaded, allStudents, firestoreStudents]);

  const gradeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allStudents.length };
    for (const g of GRADE_LEVELS) counts[g] = 0;
    for (const s of allStudents) {
      counts[s.gradeLevel] = (counts[s.gradeLevel] ?? 0) + 1;
    }
    return counts;
  }, [allStudents]);

  const genderCounts = useMemo(() => {
    const counts: Record<'all' | StudentGender, number> = {
      all: allStudents.length,
      male: 0,
      female: 0,
    };
    for (const s of allStudents) {
      counts[resolveStudentGender(s)] += 1;
    }
    return counts;
  }, [allStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allStudents.filter((s) => {
      if (selectedGrade !== 'all' && s.gradeLevel !== selectedGrade) return false;
      if (selectedGender !== 'all' && resolveStudentGender(s) !== selectedGender) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'gender_boys_first') {
      sorted.sort((a, b) => {
        const aRank = resolveStudentGender(a) === 'male' ? 0 : 1;
        const bRank = resolveStudentGender(b) === 'male' ? 0 : 1;
        if (aRank !== bRank) return aRank - bRank;
        return a.studentCode.localeCompare(b.studentCode, undefined, { numeric: true });
      });
    } else if (sortBy === 'grade_asc') {
      sorted.sort(
        (a, b) =>
          GRADE_LEVELS.indexOf(a.gradeLevel) - GRADE_LEVELS.indexOf(b.gradeLevel) ||
          a.studentCode.localeCompare(b.studentCode, undefined, { numeric: true })
      );
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => {
        const aTime = a.createdAtMs ?? 0;
        const bTime = b.createdAtMs ?? 0;
        if (bTime !== aTime) return bTime - aTime;
        return b.studentCode.localeCompare(a.studentCode, undefined, { numeric: true });
      });
    } else {
      sorted.sort((a, b) => a.studentCode.localeCompare(b.studentCode, undefined, { numeric: true }));
    }
    return sorted;
  }, [allStudents, searchQuery, selectedGrade, selectedGender, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedGrade, selectedGender, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const displayedStudents = useMemo(() => {
    if (showAllStudents) return filteredStudents;
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, currentPage, showAllStudents]);

  const nextSuggestedCode = useMemo(() => {
    let maxNum = 0;
    for (const s of allStudents) {
      const match = s.studentCode.match(/\d+/);
      if (match) {
        const num = Number(match[0]);
        if (Number.isFinite(num) && num > maxNum) maxNum = num;
      }
    }
    return `#${String(maxNum + 1).padStart(3, '0')}`;
  }, [allStudents]);

  const handleSaveStudent = async (values: StudentFormValues, existingId?: string) => {
    if (!user || !isAdmin) {
      throw new Error('صلاحية الإضافة والتعديل متاحة لحساب المشرف فقط.');
    }

    const normalizedName = values.fullName.trim().replace(/\s+/g, ' ');
    const duplicate = allStudents.find(
      (s) =>
        s.id !== existingId &&
        s.fullName.trim().replace(/\s+/g, ' ') === normalizedName
    );
    if (duplicate) {
      throw new Error(
        `الاسم "${normalizedName}" مسجل بالفعل برقم (${duplicate.studentCode}). يرجى كتابة الاسم الرباعي أو تعديل السجل الموجود.`
      );
    }

    const docId =
      existingId && BLUEPRINT_LIMITS.ID_PATTERN.test(existingId)
        ? existingId
        : `stu-${Date.now()}`;

    const docPath = `students/${docId}`;
    const studentRef = doc(db, 'students', docId);
    const existsInFirestore = firestoreStudents.some((s) => s.id === docId);

    const payloadBase = {
      id: docId,
      studentCode: values.studentCode.trim(),
      fullName: normalizedName,
      gradeLevel: values.gradeLevel,
      gender: values.gender,
      avatarKey: values.avatarKey,
      photoDataUrl: values.photoDataUrl.trim(),
      visibility: 'public' as const,
    };

    try {
      if (existsInFirestore) {
        try {
          await updateDoc(studentRef, {
            ...payloadBase,
            updatedAt: serverTimestamp(),
          });
        } catch (updateErr) {
          // If an older document had legacy schema fields from earlier versions, replace it cleanly
          const code = (updateErr as { code?: string })?.code ?? '';
          if (code === 'permission-denied') {
            await deleteDoc(studentRef);
            await setDoc(studentRef, {
              ...payloadBase,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            throw updateErr;
          }
        }
        showToast(`تم تحديث بيانات الطالب ${payloadBase.fullName} بنجاح.`);
      } else {
        await setDoc(studentRef, {
          ...payloadBase,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(
          existingId
            ? `تم حفظ تعديلات الطالب ${payloadBase.fullName} في السجل السحابي.`
            : `تمت إضافة الطالب ${payloadBase.fullName} (${payloadBase.studentCode}) للمشروع.`
        );
      }
    } catch (error) {
      handleFirestoreError(
        error,
        existsInFirestore ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
    }
  };

  const handleDeleteStudent = async (student: StudentRecord) => {
    if (!user || !isAdmin) {
      throw new Error('صلاحية الحذف متاحة لحساب المشرف فقط.');
    }

    try {
      await deleteDoc(doc(db, 'students', student.id));
      setActiveStudent(null);
      showToast(`تم حذف الطالب ${student.fullName} نهائياً من العرض العام.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `students/${student.id}`);
    }
  };

  const handleHeroPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin || !user) return;
    setSavingHeroPhoto(true);
    try {
      const compressed = await compressHeroImageToDataUrl(file);
      await setDoc(doc(db, 'siteSettings', 'hero'), {
        id: 'hero',
        heroPhotoDataUrl: compressed,
        visibility: 'public',
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      showToast('تم تحديث صورة الشاشة الرئيسية بنجاح وستظهر لجميع الزوار.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر حفظ صورة الشاشة الرئيسية، يرجى المحاولة مرة أخرى.';
      showToast(msg);
    } finally {
      setSavingHeroPhoto(false);
      if (heroFileInputRef.current) heroFileInputRef.current.value = '';
    }
  };

  const handleResetHeroPhoto = async () => {
    if (!isAdmin || !user || savingHeroPhoto) return;
    setSavingHeroPhoto(true);
    try {
      await deleteDoc(doc(db, 'siteSettings', 'hero'));
      showToast('تمت استعادة صورة الشاشة الافتراضية.');
    } catch {
      showToast('تعذر استعادة الصورة الافتراضية، يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingHeroPhoto(false);
    }
  };

  const handlePrimaryHeaderAction = () => {
    if (isAdmin) {
      setEditingStudent(null);
      setFormModalOpen(true);
    } else {
      setLoginModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] dark:bg-[#09090B] text-[#09090B] dark:text-zinc-50 transition-colors duration-200">
      <VisitorProtectionShield isAdmin={isAdmin} pauseBlurCurtain={loginModalOpen} />
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#F8F9FA]/95 dark:bg-[#09090B]/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#overview"
            className="font-ruqaa text-base sm:text-xl font-bold text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 leading-relaxed"
          >
            مشروع المعلمه : مريم عبد القوي
          </a>

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400"
          >
            <a
              href="#overview"
              className="hover:text-zinc-950 dark:hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              عن المشروع
            </a>
            <a
              href="#directory"
              className="hover:text-zinc-950 dark:hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              قائمة الطلاب
            </a>
            <a
              href="#supervision"
              className="hover:text-zinc-950 dark:hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              الإشراف العام
            </a>
          </nav>

          <div className="shrink-0 flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="عرض باركود الموقع"
              title="باركود الموقع"
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <QrCode className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {isAdmin ? (
                <>
                  <Plus className="w-4 h-4" />
                  <span>إضافة طالب</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>دخول المشرف</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-6 z-50 bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm px-4 py-3 rounded-xl shadow-lg border border-zinc-800 dark:border-zinc-300 max-w-sm"
        >
          {toastMessage}
        </div>
      )}

      <main className="flex-1">
        {/* Hero Split Section */}
        <section id="overview" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 sm:p-10"
            >
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                  مدرسة عزبة البوصه الثانويه المشتركه · مشروع مادة الرياضيات
                </p>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-zinc-950 dark:text-zinc-50 leading-[1.2] tracking-tight text-balance">
                  طلاب مدرسة عزبة البوصه الثانويه المشتركه
                </h1>

                <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                  منصة تفاعلية متحركة تعرض صور وأسماء طلاب مدرسة عزبة البوصه الثانويه المشتركه المشاركين في مشروع مادة الرياضيات تحت إشراف معلمة الرياضيات Mis Mariam Abdelqawy. التصفح متاح للجميع، والإضافة والتعديل مخصصان للمشرف فقط.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-4">
                <a
                  href="#directory"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>استعراض الطلاب</span>
                  <ArrowUpLeft className="w-4 h-4" />
                </a>

                {!isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    تسجيل دخول المشرف لإضافة طالب
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudent(null);
                      setFormModalOpen(true);
                    }}
                    className="px-4 py-2.5 text-sm font-medium text-[#1D4ED8] dark:text-blue-400 hover:text-[#1E40AF] dark:hover:text-blue-300 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    + إضافة طالب جديد
                  </button>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900 min-h-[300px]"
            >
              <img
                src={customHeroPhotoUrl || DEFAULT_HERO_IMAGE}
                alt="طلبة مدرسة عزبة البوصه الثانويه المشتركه أثناء العمل على مشروع مادة الرياضيات"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                draggable={isAdmin}
                className={`w-full h-full lg:h-full object-cover ${!isAdmin ? 'pointer-events-none select-none' : ''}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

              {isAdmin && (
                <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
                  <input
                    ref={heroFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleHeroPhotoFileChange}
                    className="hidden"
                    id="hero-banner-photo-upload"
                  />
                  <label
                    htmlFor="hero-banner-photo-upload"
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950/80 hover:bg-zinc-950 text-white border border-white/20 backdrop-blur-sm transition-colors whitespace-nowrap ${
                      savingHeroPhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{savingHeroPhoto ? 'جارٍ حفظ الصورة...' : 'تغيير صورة الشاشة'}</span>
                  </label>

                  {customHeroPhotoUrl && (
                    <button
                      type="button"
                      disabled={savingHeroPhoto}
                      onClick={() => void handleResetHeroPhoto()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-zinc-950/75 hover:bg-zinc-950 text-zinc-200 border border-white/15 backdrop-blur-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة الافتراضية</span>
                    </button>
                  )}
                </div>
              )}

              <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 text-white flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-white/80 mb-1">مدرسة عزبة البوصه الثانويه المشتركه</p>
                  <p className="font-display text-lg sm:text-xl font-bold">
                    الطلاب المشاركون في مشروع مادة الرياضيات
                  </p>
                </div>
                <div className="text-xs text-white/90 font-medium">
                  Managed by mis Mariam abdelqawy · معلمة رياضيات
                </div>
              </div>
            </motion.div>
          </div>

          {/* Full-Width 4-Column KPI Strip Below Split */}
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">إجمالي الطلبة المشاركين</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                {allStudents.length}
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">الصفوف الثانوية</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                {GRADE_LEVELS.length}
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">المادة الدراسية</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                الرياضيات
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">صلاحية الدخول الحالية</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#1D4ED8] dark:text-blue-400">
                {isAdmin ? 'حساب المشرف' : 'عرض عام مفتوح'}
              </div>
            </div>
          </div>
        </section>

        {/* Animated Marquee Ribbon Divider */}
        <div className="border-y border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 overflow-hidden py-3 select-none">
          <div className="animate-marquee-rtl text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 font-medium whitespace-nowrap">
            <span className="mx-6">مدرسة عزبة البوصه الثانويه المشتركه</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">مشروع مادة الرياضيات · الطلاب المشاركون</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">عرض مفتوح للزوار والطلبة</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">Managed by mis Mariam abdelqawy · معلمة رياضيات</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">مدرسة عزبة البوصه الثانويه المشتركه</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">مشروع مادة الرياضيات · الطلاب المشاركون</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">عرض مفتوح للزوار والطلبة</span>
            <span aria-hidden="true">·</span>
            <span className="mx-6">Managed by mis Mariam abdelqawy · معلمة رياضيات</span>
            <span aria-hidden="true">·</span>
          </div>
        </div>

        {/* Main Student Directory & Animated Showcase */}
        <section id="directory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
          {/* Visitor / Admin Workspace Bar */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {isAdmin
                  ? 'وضع المشرف النشط · صلاحيات الإدارة مفعلة'
                  : user
                    ? 'عرض الزوار · هذا الحساب ليس حساب مشرف'
                    : 'العرض العام المفتوح للزوار'}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isAdmin
                  ? 'يمكنك إضافة أي طالب جديد بصورته واسمه بالعربية أو تعديل البيانات.'
                  : 'تتصفح الآن قائمة الطلاب بحرية، والإضافة والتعديل مخصصان للمشرف فقط.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudent(null);
                      setFormModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة طالب جديد</span>
                  </button>
                  <button
                    type="button"
                    disabled={renumberingCodes || allStudents.length === 0}
                    onClick={() => void rewriteAllStudentCodesInFirestore(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ListOrdered className="w-4 h-4" />
                    <span>{renumberingCodes ? 'جارٍ الترقيم...' : 'إعادة ترقيم من #001'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => signOutAdmin()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </>
              ) : (
                <>
                  {user && (
                    <button
                      type="button"
                      onClick={() => signOutAdmin()}
                      className="px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      خروج من الحساب
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4" />
                    <span>دخول المشرف لإضافة طالب</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {firestoreError && (
            <div className="mb-6 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 rounded-xl p-4 text-xs">
              تعذر تحميل بيانات الطلاب من السجل السحابي حالياً، يرجى إعادة المحاولة.
            </div>
          )}

          {/* Controls: Search, Grade Filter Tabs, Sort & View Switcher */}
          <div className="space-y-4 mb-8">
            <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
              <div className="relative flex-1 max-w-xl">
                <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الطالب بالعربي أو رقم الطالب..."
                  className="w-full pr-10 pl-4 py-2.5 text-sm bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="ترتيب الطلاب"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3.5 py-2.5 text-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                >
                  <option value="gender_boys_first">الأولاد أولاً ثم البنات</option>
                  <option value="code_asc">الترتيب الرقمي للطلاب</option>
                  <option value="grade_asc">حسب الصف الدراسي</option>
                  <option value="newest">الأحدث إضافة</option>
                </select>

                <div
                  role="group"
                  aria-label="نمط عرض الطلاب"
                  className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>شبكة متحركة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('carousel')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'carousel'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>شريط متحرك</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'table'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>جدول منظم</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Grade Level & Gender Filter Bars (Interactive Segmented Buttons) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="تصفية حسب الصف الثانوي"
                className="flex flex-wrap items-center gap-1.5 p-1.5 bg-zinc-200/60 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl overflow-x-auto"
              >
                <button
                  type="button"
                  onClick={() => setSelectedGrade('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    selectedGrade === 'all'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  جميع الصفوف ({gradeCounts.all})
                </button>
                {GRADE_LEVELS.map((grade) => (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => setSelectedGrade(grade)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      selectedGrade === grade
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    {grade} ({gradeCounts[grade] ?? 0})
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="تصفية حسب النوع (بنين وبنات)"
                className="inline-flex items-center gap-1.5 p-1.5 bg-zinc-200/60 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setSelectedGender('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    selectedGender === 'all'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  الكل ({genderCounts.all})
                </button>
                {STUDENT_GENDERS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGender(g)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      selectedGender === g
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    {GENDER_LABELS[g]} ({genderCounts[g]})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Loading / Empty / Search Empty States */}
          {!studentsLoaded ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex items-center gap-4 animate-pulse"
                >
                  <div className="w-24 h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-3 w-24 bg-zinc-200 dark:bg-zinc-800 rounded" />
                    <div className="h-5 w-40 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : allStudents.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center space-y-4">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                لا يوجد طلاب مضافون حتى الآن
              </h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                {isAdmin
                  ? 'ابدأ بإضافة طلاب المشروع بصورهم وأسمائهم بالعربية لتظهر فوراً للجميع.'
                  : 'سيتم عرض طلاب مدرسة عزبة البوصه الثانويه المشتركه هنا فور إضافتهم من المشرف.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingStudent(null);
                    setFormModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة أول طالب</span>
                </button>
              )}
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center space-y-3">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                لا توجد نتائج مطابقة لبحثك
              </h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                جرّب تعديل كلمات البحث أو إعادة اختيار جميع الصفوف.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGrade('all');
                  setSelectedGender('all');
                }}
                className="px-4 py-2 text-sm font-medium bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-lg hover:bg-zinc-800 dark:hover:bg-white transition-colors cursor-pointer"
              >
                إعادة ضبط البحث
              </button>
            </div>
          ) : viewMode === 'carousel' ? (
            <ShowcaseCarousel
              students={filteredStudents}
              isAdmin={isAdmin}
              onSelect={(s) => setActiveStudent(s)}
            />
          ) : viewMode === 'table' ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="bg-zinc-50 dark:bg-zinc-950/70 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                    <tr>
                      <th className="py-3.5 px-4 font-medium">الرقم</th>
                      <th className="py-3.5 px-4 font-medium">الطالب</th>
                      <th className="py-3.5 px-4 font-medium">الصف الدراسي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {displayedStudents.map((student) => (
                      <tr
                        key={student.id}
                        onClick={() => setActiveStudent(student)}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                          {student.studentCode}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <StudentAvatar
                              fullName={student.fullName}
                              studentCode={student.studentCode}
                              gradeLevel={student.gradeLevel}
                              avatarKey={student.avatarKey}
                              photoDataUrl={student.photoDataUrl}
                              sizeClass="w-11 h-11"
                              protectMedia={!isAdmin}
                            />
                            <span className="font-semibold text-zinc-950 dark:text-zinc-50">{student.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
                          {student.gradeLevel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* 3-Column Animated Grid: Photo next to Arabic Name */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedStudents.map((student, idx) => (
                <motion.button
                  key={student.id}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min((idx % 6) * 0.035, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onClick={() => setActiveStudent(student)}
                  className="text-right bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 hover:border-zinc-400 dark:hover:border-zinc-600 hover:-translate-y-1 transition-transform duration-200 cursor-pointer flex items-center gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <StudentAvatar
                    fullName={student.fullName}
                    studentCode={student.studentCode}
                    gradeLevel={student.gradeLevel}
                    avatarKey={student.avatarKey}
                    photoDataUrl={student.photoDataUrl}
                    sizeClass="w-24 h-24"
                    protectMedia={!isAdmin}
                  />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono tabular-nums font-medium text-zinc-800 dark:text-zinc-200">
                        {student.studentCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{student.gradeLevel}</span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 truncate leading-snug">
                      {student.fullName}
                    </h3>
                  </div>
                </motion.button>
              ))}
            </div>
          )}

          {/* Pagination & Full-List Toggle */}
          {filteredStudents.length > PAGE_SIZE && viewMode !== 'carousel' && (
            <div className="mt-10 pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
                {showAllStudents
                  ? `يتم عرض جميع الطلبة (${filteredStudents.length})`
                  : `صفحة ${currentPage} من ${totalPages} · إجمالي ${filteredStudents.length} طالباً`}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!showAllStudents && (
                  <>
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                    >
                      السابق
                    </button>

                    <div className="hidden sm:flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`w-9 h-9 text-xs font-mono tabular-nums rounded-lg transition-colors cursor-pointer ${
                            page === currentPage
                              ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {page}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                    >
                      التالي
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowAllStudents((v) => !v)}
                  className="px-4 py-2 text-xs font-medium bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-lg hover:bg-zinc-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {showAllStudents
                    ? 'العودة للعرض بالصفحات'
                    : `عرض الكل دفعة واحدة (${filteredStudents.length})`}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* School Project Supervision Section */}
        <section
          id="supervision"
          className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7 space-y-3">
              <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                مدرسة عزبة البوصه الثانويه المشتركه · مشروع مادة الرياضيات
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight">
                إشراف معلمة الرياضيات على الطلاب المشاركين في المشروع
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                توثّق هذه المنصة مشاركة طلاب مدرسة عزبة البوصه الثانويه المشتركه في مشروع مادة الرياضيات بعرض صورة كل طالب واسمه بالعربية، مع إتاحة التصفح للجميع وقصر الإضافة والتعديل على المشرف.
              </p>
            </div>

            <div className="md:col-span-5 bg-[#F8F9FA] dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                <span>معلمة رياضيات · المشرفة على المشروع</span>
              </div>
              <div
                dir="ltr"
                className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight text-left"
              >
                Managed by mis Mariam abdelqawy
              </div>
              <div className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                مدرسة عزبة البوصه الثانويه المشتركه — معلمة رياضيات
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Static QR Code Share Section */}
        <SiteQrSection onNotify={showToast} />
      </main>

      {/* Modern Footer with Distinguished Bottom Watermark Signatures */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-[#F8F9FA] dark:bg-[#09090B] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            © ٢٠٢٦ مدرسة عزبة البوصه الثانويه المشتركه — مشروع المعلمه : مريم عبد القوي · التصفح متاح للجميع
          </div>

          <div
            dir="ltr"
            className="flex flex-wrap items-center justify-center gap-4 text-[11px] tracking-wide text-zinc-500/80 dark:text-zinc-400/80 select-none"
          >
            <span className="font-medium text-zinc-600 dark:text-zinc-300">
              Managed by mis Mariam abdelqawy (Math Teacher)
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
              |
            </span>
            <span className="font-mono text-zinc-500/75 dark:text-zinc-400/75 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              powered by Alhamza Mohammed Elfoly
            </span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <StudentModal
        student={activeStudent}
        isAdmin={isAdmin}
        onClose={() => setActiveStudent(null)}
        onEdit={(student) => {
          setActiveStudent(null);
          setEditingStudent(student);
          setFormModalOpen(true);
        }}
        onDelete={handleDeleteStudent}
      />

      <AdminLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={() => showToast('تم تسجيل دخول المشرف بنجاح.')}
      />

      <StudentFormModal
        open={formModalOpen}
        editingStudent={editingStudent}
        nextSuggestedCode={nextSuggestedCode}
        onClose={() => {
          setFormModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      <SiteQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onNotify={showToast}
      />
    </div>
  );
}
