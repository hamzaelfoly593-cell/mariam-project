import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Download, QrCode, RefreshCw, X } from 'lucide-react';

export const PUBLIC_VISITOR_SITE_URL =
  'https://ais-pre-akicmep3cx6lj2cn6svhkz-934798749312.europe-west2.run.app';

const QR_DOWNLOAD_FILENAME = 'ezbet-elbosa-math-project-qr.png';

function useSiteQrDataUrl(url: string) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    QRCode.toDataURL(url, {
      width: 1024,
      margin: 3,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!active) return;
        setQrDataUrl(dataUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('تعذر توليد صورة الباركود، يرجى المحاولة مرة أخرى.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [url, attempt]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return { qrDataUrl, loading, error, retry };
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when Clipboard API is blocked in embedded contexts
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

interface QrFrameProps {
  qrDataUrl: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  sizeClass: string;
}

function QrImageFrame({ qrDataUrl, loading, error, onRetry, sizeClass }: QrFrameProps) {
  return (
    <div
      className={`bg-white p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 inline-flex items-center justify-center shrink-0 ${sizeClass}`}
    >
      {loading ? (
        <div
          aria-label="جارٍ تجهيز الباركود"
          className="w-full h-full rounded-lg bg-zinc-100 animate-pulse flex items-center justify-center text-zinc-400"
        >
          <QrCode className="w-8 h-8" />
        </div>
      ) : error || !qrDataUrl ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2 text-center">
          <span className="text-[11px] text-zinc-600">{error ?? 'تعذر التحميل'}</span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        <img
          src={qrDataUrl}
          alt="باركود الرابط العام لموقع مدرسة عزبة البوصه الثانويه المشتركه"
          decoding="async"
          className="w-full h-full object-contain block"
        />
      )}
    </div>
  );
}

interface SiteQrSectionProps {
  onNotify?: (message: string) => void;
}

export function SiteQrSection({ onNotify }: SiteQrSectionProps) {
  const { qrDataUrl, loading, error, retry } = useSiteQrDataUrl(PUBLIC_VISITOR_SITE_URL);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextSafely(PUBLIC_VISITOR_SITE_URL);
    if (ok) {
      setCopied(true);
      onNotify?.('تم نسخ رابط الموقع العام بنجاح.');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      onNotify?.('تعذر نسخ الرابط تلقائياً، يمكنك مسح الباركود مباشرة.');
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    triggerPngDownload(qrDataUrl, QR_DOWNLOAD_FILENAME);
    onNotify?.('تم تحميل صورة الباركود بجودة عالية.');
  };

  return (
    <section
      id="site-qr"
      aria-labelledby="site-qr-heading"
      className="border-t border-zinc-200 dark:border-zinc-800 bg-[#F8F9FA] dark:bg-[#09090B] py-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex-1 min-w-0 space-y-3 text-center md:text-right">
            <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
              مشاركة الموقع · رابط الزوار الدائم
            </p>
            <h2
              id="site-qr-heading"
              className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight text-balance"
            >
              باركود الوصول السريع لموقع المدرسة
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl mx-auto md:mx-0">
              امسح الباركود بكاميرا الهاتف لفتح الموقع العام مباشرة، أو حمّل صورة الباركود الصافية بجودة عالية لمشاركتها أو طباعتها.
            </p>

            <div
              dir="ltr"
              className="font-mono text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3.5 py-2.5 truncate max-w-xl mx-auto md:mx-0 select-all"
              title={PUBLIC_VISITOR_SITE_URL}
            >
              {PUBLIC_VISITOR_SITE_URL}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                type="button"
                disabled={loading || !qrDataUrl}
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Download className="w-4 h-4" />
                <span>تحميل صورة الباركود</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تم نسخ الرابط</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 shrink-0">
            <QrImageFrame
              qrDataUrl={qrDataUrl}
              loading={loading}
              error={error}
              onRetry={retry}
              sizeClass="w-44 h-44 sm:w-48 sm:h-48"
            />
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              وجّه كاميرا الهاتف للمسح الفوري
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

interface SiteQrModalProps {
  open: boolean;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export function SiteQrModal({ open, onClose, onNotify }: SiteQrModalProps) {
  const { qrDataUrl, loading, error, retry } = useSiteQrDataUrl(PUBLIC_VISITOR_SITE_URL);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleCopy = async () => {
    const ok = await copyTextSafely(PUBLIC_VISITOR_SITE_URL);
    if (ok) {
      setCopied(true);
      onNotify?.('تم نسخ رابط الموقع العام بنجاح.');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      onNotify?.('تعذر نسخ الرابط تلقائياً، يمكنك مسح الباركود مباشرة.');
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    triggerPngDownload(qrDataUrl, QR_DOWNLOAD_FILENAME);
    onNotify?.('تم تحميل صورة الباركود بجودة عالية.');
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
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="site-qr-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl relative"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة الباركود"
              className="absolute top-5 left-5 w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5 pl-12">
              <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                مدرسة عزبة البوصه الثانويه المشتركه · رابط الزوار الدائم
              </p>
              <h2
                id="site-qr-modal-title"
                className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight"
              >
                باركود الموقع
              </h2>
            </div>

            <div className="mt-6 flex flex-col items-center gap-4">
              <QrImageFrame
                qrDataUrl={qrDataUrl}
                loading={loading}
                error={error}
                onRetry={retry}
                sizeClass="w-56 h-56 sm:w-60 sm:h-60"
              />

              <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center">
                امسح الكود بكاميرا الهاتف لفتح صفحة طلاب المشروع مباشرة
              </p>

              <div
                dir="ltr"
                className="w-full font-mono text-[11px] text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-center truncate select-all"
                title={PUBLIC_VISITOR_SITE_URL}
              >
                {PUBLIC_VISITOR_SITE_URL}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                disabled={loading || !qrDataUrl}
                onClick={handleDownload}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Download className="w-4 h-4" />
                <span>تحميل صورة الباركود</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
