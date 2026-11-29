import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, Eye, Pencil, Trash2, X } from 'lucide-react';
import {
  GENDER_SINGULAR_LABELS,
  resolveStudentGender,
  StudentRecord,
} from '../types/student';
import { getStudentPhotoSrc, StudentAvatar } from './StudentAvatar';

interface StudentModalProps {
  student: StudentRecord | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (student: StudentRecord) => void;
  onDelete: (student: StudentRecord) => Promise<void>;
}

export function StudentModal({
  student,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}: StudentModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [holdingPreview, setHoldingPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDeleting(false);
    setHoldingPreview(false);
    setErrorMsg(null);
  }, [student]);

  useEffect(() => {
    if (!student) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [student, deleting, onClose]);

  // Immediately close hold-to-preview if focus leaves, tab hides, or any key is pressed
  useEffect(() => {
    if (!holdingPreview) return;
    const endHold = () => setHoldingPreview(false);
    window.addEventListener('blur', endHold);
    window.addEventListener('pointerup', endHold);
    window.addEventListener('pointercancel', endHold);
    window.addEventListener('touchend', endHold);
    window.addEventListener('touchcancel', endHold);
    window.addEventListener('keydown', endHold, true);
    document.addEventListener('visibilitychange', endHold);
    return () => {
      window.removeEventListener('blur', endHold);
      window.removeEventListener('pointerup', endHold);
      window.removeEventListener('pointercancel', endHold);
      window.removeEventListener('touchend', endHold);
      window.removeEventListener('touchcancel', endHold);
      window.removeEventListener('keydown', endHold, true);
      document.removeEventListener('visibilitychange', endHold);
    };
  }, [holdingPreview]);

  const handleDeleteClick = async () => {
    if (!student || deleting) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      await onDelete(student);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حذف الطالب من العرض العام. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const photoSrc = student ? getStudentPhotoSrc(student.avatarKey, student.photoDataUrl) : null;

  const handleAdminDownloadPhoto = async () => {
    if (!isAdmin || !student || !photoSrc) return;
    const safeFileName = `${student.fullName.replace(/[\\/:*?"<>|]/g, '').trim() || student.studentCode}.jpg`;

    try {
      if (photoSrc.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = photoSrc;
        a.download = safeFileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }

      const res = await fetch(photoSrc);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = safeFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch {
      const a = document.createElement('a');
      a.href = photoSrc;
      a.download = safeFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const startHold = () => {
    if (!photoSrc) return;
    setHoldingPreview(true);
  };

  const stopHold = () => {
    setHoldingPreview(false);
  };

  return (
    <AnimatePresence>
      {student && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            if (!deleting && !holdingPreview) onClose();
          }}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl relative"
          >
            <button
              type="button"
              disabled={deleting}
              onClick={onClose}
              aria-label="إغلاق نافذة الطالب"
              className="absolute top-5 left-5 w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div
                role={!isAdmin && photoSrc ? 'button' : undefined}
                tabIndex={!isAdmin && photoSrc ? 0 : undefined}
                aria-label={!isAdmin && photoSrc ? 'اضغط باستمرار على الصورة للمعاينة' : undefined}
                onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                onPointerDown={
                  !isAdmin && photoSrc
                    ? (e) => {
                        if (e.isPrimary) startHold();
                      }
                    : undefined
                }
                onPointerUp={!isAdmin ? stopHold : undefined}
                onPointerLeave={!isAdmin ? stopHold : undefined}
                onPointerCancel={!isAdmin ? stopHold : undefined}
                onTouchStart={
                  !isAdmin && photoSrc
                    ? (e) => {
                        if (e.touches.length > 1) {
                          stopHold();
                        } else {
                          startHold();
                        }
                      }
                    : undefined
                }
                onTouchMove={
                  !isAdmin
                    ? (e) => {
                        if (e.touches.length > 1) stopHold();
                      }
                    : undefined
                }
                onTouchEnd={!isAdmin ? stopHold : undefined}
                onTouchCancel={!isAdmin ? stopHold : undefined}
                className={`relative shrink-0 rounded-xl overflow-hidden ${
                  !isAdmin && photoSrc ? 'touch-none select-none cursor-pointer' : ''
                }`}
              >
                <StudentAvatar
                  fullName={student.fullName}
                  studentCode={student.studentCode}
                  gradeLevel={student.gradeLevel}
                  avatarKey={student.avatarKey}
                  photoDataUrl={student.photoDataUrl}
                  sizeClass="w-32 h-32"
                  protectMedia={!isAdmin}
                  blurred={!isAdmin && !holdingPreview}
                  priority
                />

                {!isAdmin && photoSrc && !holdingPreview && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 z-20 bg-zinc-950/35 flex flex-col items-center justify-center gap-1.5 p-2 text-center text-white pointer-events-none select-none"
                  >
                    <Eye className="w-5 h-5 text-white drop-shadow" />
                    <span className="text-[11px] font-semibold leading-tight drop-shadow">
                      اضغط باستمرار
                      <br />
                      للمعاينة
                    </span>
                  </div>
                )}

                {!isAdmin && photoSrc && holdingPreview && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 z-20 overflow-hidden flex flex-col items-center justify-center gap-3 -rotate-24 scale-125 pointer-events-none select-none"
                  >
                    <span className="text-[9px] font-semibold tracking-wide text-white/35 drop-shadow whitespace-nowrap">
                      مدرسة عزبة البوصه · محمي
                    </span>
                    <span className="text-[9px] font-semibold tracking-wide text-white/35 drop-shadow whitespace-nowrap">
                      محمي · للعرض فقط
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300 font-medium">
                    {student.studentCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{student.gradeLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{GENDER_SINGULAR_LABELS[resolveStudentGender(student)]}</span>
                </div>

                <h2
                  id="student-modal-title"
                  className="text-2xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight"
                >
                  {student.fullName}
                </h2>

                <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 leading-relaxed">
                  مدرسة عزبة البوصه الثانويه المشتركه · مشروع مادة الرياضيات
                  <br />
                  إشراف معلمة الرياضيات Mis Mariam Abdelqawy
                </p>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg p-3"
              >
                {errorMsg}
              </div>
            )}

            <div className="mt-8 pt-5 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {isAdmin
                  ? 'صلاحيات المشرف مفعلة للتعديل والتحميل والحذف'
                  : 'الصور محمية ضد التحميل والحفظ للزوار'}
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                {isAdmin && (
                  <>
                    {photoSrc && (
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void handleAdminDownloadPhoto()}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#1D4ED8] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-950 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        <span>تحميل الصورة</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => onEdit(student)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDeleteClick}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-950 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{deleting ? 'جارٍ الحذف...' : 'حذف نهائي'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={deleting}
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-white dark:text-zinc-950 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
