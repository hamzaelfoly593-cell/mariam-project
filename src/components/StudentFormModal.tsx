import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trash2, Upload, X } from 'lucide-react';
import {
  AVATAR_KEYS,
  AvatarKey,
  BLUEPRINT_LIMITS,
  GRADE_LEVELS,
  GradeLevel,
  inferArabicGender,
  resolveStudentGender,
  StudentFormValues,
  StudentGender,
  StudentRecord,
  validateStudentForm,
} from '../types/student';
import { StudentAvatar } from './StudentAvatar';

interface StudentFormModalProps {
  open: boolean;
  editingStudent: StudentRecord | null;
  nextSuggestedCode: string;
  onClose: () => void;
  onSave: (values: StudentFormValues, existingId?: string) => Promise<void>;
}

const AVATAR_LABELS: Record<AvatarKey, string> = {
  monogram: 'أحرف هندسية (Monogram)',
  portrait_1: 'صورة طالب ١',
  portrait_2: 'صورة طالبة ٢',
  portrait_3: 'صورة طالب ٣',
  portrait_4: 'صورة طالبة ٤',
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة.'));
      img.onload = () => {
        const maxSize = 320;
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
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

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 95000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > BLUEPRINT_LIMITS.PHOTO_MAX) {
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

export function StudentFormModal({
  open,
  editingStudent,
  nextSuggestedCode,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [values, setValues] = useState<StudentFormValues>({
    studentCode: nextSuggestedCode,
    fullName: '',
    gradeLevel: GRADE_LEVELS[0],
    gender: 'male',
    avatarKey: 'monogram',
    photoDataUrl: '',
  });
  const [genderTouched, setGenderTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingStudent) {
      setValues({
        studentCode: editingStudent.studentCode,
        fullName: editingStudent.fullName,
        gradeLevel: editingStudent.gradeLevel,
        gender: resolveStudentGender(editingStudent),
        avatarKey: editingStudent.avatarKey,
        photoDataUrl: editingStudent.photoDataUrl ?? '',
      });
      setGenderTouched(true);
    } else {
      setValues({
        studentCode: nextSuggestedCode,
        fullName: '',
        gradeLevel: GRADE_LEVELS[0],
        gender: 'male',
        avatarKey: 'monogram',
        photoDataUrl: '',
      });
      setGenderTouched(false);
    }
    setErrorMsg(null);
  }, [open, editingStudent, nextSuggestedCode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setProcessingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setValues((prev) => ({ ...prev, photoDataUrl: compressed }));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    } finally {
      setProcessingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateStudentForm(values);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave(values, editingStudent?.id);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ بيانات الطالب.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-form-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl relative my-auto"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نموذج الطالب"
              className="absolute top-5 left-5 w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2
              id="student-form-title"
              className="text-xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight mb-1"
            >
              {editingStudent ? 'تعديل بيانات الطالب' : 'إضافة طالب للمشروع المدرسي'}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
              مدرسة عزبة البوصه الثانويه المشتركه · أضف صورة الطالب واسمه بالعربية.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Photo Upload + Live Preview */}
              <div className="bg-[#F8F9FA] dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <StudentAvatar
                  fullName={values.fullName || 'طالب جديد'}
                  studentCode={values.studentCode}
                  gradeLevel={values.gradeLevel}
                  avatarKey={values.avatarKey}
                  photoDataUrl={values.photoDataUrl}
                  sizeClass="w-20 h-20"
                  protectMedia={false}
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">صورة الطالب الشخصية</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      id="student-photo-upload"
                    />
                    <label
                      htmlFor="student-photo-upload"
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{processingPhoto ? 'جارٍ تجهيز الصورة...' : 'رفع صورة من الجهاز'}</span>
                    </label>

                    {values.photoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setValues((prev) => ({ ...prev, photoDataUrl: '' }))}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-950/80 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة الصورة</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    تظهر الصورة بجانب اسم الطالب مباشرة في البطاقة.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-8">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    اسم الطالب الكامل بالعربية
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                    value={values.fullName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setValues((prev) => ({
                        ...prev,
                        fullName: nextName,
                        gender: genderTouched ? prev.gender : inferArabicGender(nextName),
                      }));
                    }}
                    placeholder="مثال: عمر شريف المنصوري"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    required
                  />
                </div>

                <div className="sm:col-span-4">
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    النوع (للترتيب)
                  </span>
                  <div
                    role="group"
                    aria-label="تحديد نوع الطالب"
                    className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg"
                  >
                    {(
                      [
                        { value: 'male', label: 'ولد (بنين)' },
                        { value: 'female', label: 'بنت (بنات)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={values.gender === opt.value}
                        onClick={() => {
                          setGenderTouched(true);
                          setValues((prev) => ({ ...prev, gender: opt.value as StudentGender }));
                        }}
                        className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          values.gender === opt.value
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    رقم الطالب
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={BLUEPRINT_LIMITS.CODE_MAX}
                    value={values.studentCode}
                    onChange={(e) => setValues({ ...values, studentCode: e.target.value })}
                    placeholder="#251"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    الصف الثانوي
                  </label>
                  <select
                    value={values.gradeLevel}
                    onChange={(e) =>
                      setValues({ ...values, gradeLevel: e.target.value as GradeLevel })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    النمط الافتراضي للصورة
                  </label>
                  <select
                    value={values.avatarKey}
                    onChange={(e) =>
                      setValues({ ...values, avatarKey: e.target.value as AvatarKey })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    {AVATAR_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {AVATAR_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  أو رابط صورة مباشر (https://)
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={values.photoDataUrl.startsWith('data:') ? '' : values.photoDataUrl}
                  onChange={(e) => setValues({ ...values, photoDataUrl: e.target.value })}
                  placeholder={
                    values.photoDataUrl.startsWith('data:')
                      ? 'تم إرفاق صورة مضغوطة من الجهاز بنجاح'
                      : 'https://example.com/student-photo.jpg'
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-lg p-3"
                >
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving || processingPhoto}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {saving ? 'جارٍ الحفظ...' : editingStudent ? 'حفظ التعديلات' : 'إضافة الطالب'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
