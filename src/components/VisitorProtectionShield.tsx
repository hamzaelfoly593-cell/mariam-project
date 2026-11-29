import { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';

interface VisitorProtectionShieldProps {
  isAdmin: boolean;
  pauseBlurCurtain?: boolean;
}

export function VisitorProtectionShield({
  isAdmin,
  pauseBlurCurtain = false,
}: VisitorProtectionShieldProps) {
  const [curtainReason, setCurtainReason] = useState<'blur' | 'capture' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const captureTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3000);
  };

  const triggerCaptureCurtain = () => {
    setCurtainReason('capture');
    if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
    captureTimerRef.current = window.setTimeout(() => {
      setCurtainReason((prev) => (prev === 'capture' ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    if (isAdmin) {
      document.body.classList.remove('visitor-protected');
      setCurtainReason(null);
      setNotice(null);
      return;
    }

    document.body.classList.add('visitor-protected');

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      showNotice('تحميل الصور وحفظها غير مسموح للزوار — متاح للمشرف فقط.');
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
      showNotice('نسخ المحتوى محمي للزوار.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // PrintScreen / Snipping shortcuts (Windows & macOS)
      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen';
      const isMacScreenshot = e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key);
      const isSnipShortcut = (e.metaKey || e.ctrlKey) && e.shiftKey && key === 's';

      if (isPrintScreen || isMacScreenshot || isSnipShortcut) {
        e.preventDefault();
        triggerCaptureCurtain();
        showNotice('التقاط الشاشة محظور للزوار — متاح للمشرف فقط.');
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText('').catch(() => {});
        }
        return;
      }

      // Block Save Page, Print/PDF, View Source, DevTools shortcuts for visitors
      const isBlockedShortcut =
        e.key === 'F12' ||
        (ctrlOrMeta && ['s', 'p', 'u'].includes(key)) ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key));

      if (isBlockedShortcut) {
        e.preventDefault();
        if (key === 'p') {
          triggerCaptureCurtain();
          showNotice('الطباعة وحفظ الصفحة غير مسموحين للزوار.');
        } else {
          showNotice('حفظ المحتوى والصور غير مسموح للزوار — متاح للمشرف فقط.');
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        triggerCaptureCurtain();
        showNotice('التقاط الشاشة محظور للزوار — متاح للمشرف فقط.');
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText('').catch(() => {});
        }
      }
    };

    const handleBeforePrint = () => {
      triggerCaptureCurtain();
    };

    const handleWindowBlur = () => {
      if (pauseBlurCurtain) return;
      setCurtainReason((prev) => (prev === 'capture' ? 'capture' : 'blur'));
    };

    const handleWindowFocus = () => {
      setCurtainReason((prev) => (prev === 'blur' ? null : prev));
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (!pauseBlurCurtain) {
          setCurtainReason((prev) => (prev === 'capture' ? 'capture' : 'blur'));
        }
      } else {
        setCurtainReason((prev) => (prev === 'blur' ? null : prev));
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.body.classList.remove('visitor-protected');
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [isAdmin, pauseBlurCurtain]);

  if (isAdmin) return null;

  return (
    <>
      {curtainReason && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed inset-0 z-[100] bg-zinc-950/95 backdrop-blur-2xl flex items-center justify-center p-6 text-center select-none"
        >
          <div className="max-w-md space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-400/30 text-red-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              حماية خصوصية صور الطلاب
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {curtainReason === 'capture'
                ? 'التقاط الشاشة وتحميل صور الطلاب محظوران للزوار، هذه الصلاحية مخصصة للمشرف فقط.'
                : 'تم إخفاء المحتوى مؤقتاً لحماية صور الطلاب أثناء مغادرة النافذة. اضغط داخل الصفحة للمتابعة.'}
            </p>
            {curtainReason === 'blur' && (
              <button
                type="button"
                onClick={() => setCurtainReason(null)}
                className="px-5 py-2 text-xs font-medium bg-white text-zinc-950 rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                العودة للمشاهدة
              </button>
            )}
          </div>
        </div>
      )}

      {notice && !curtainReason && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[90] bg-zinc-950 text-white text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-lg border border-zinc-800 flex items-center gap-2 max-w-[90vw]"
        >
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </>
  );
}
