import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, Lock, Mail, X } from 'lucide-react';
import {
  signInAdminWithGoogle,
  signInAdminWithPassword,
  signOutAdmin,
  verifyAdminAccess,
} from '../firebase';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminLoginModal({ open, onClose, onSuccess }: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEmail('');
      setPassword('');
      setErrorMsg(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const cred = await signInAdminWithGoogle();
      const authorized = await verifyAdminAccess(cred.user);
      if (!authorized) {
        await signOutAdmin();
        setErrorMsg(
          'عذراً، هذا الحساب غير مصرح له بالإدارة. الدخول للإضافة مقتصر على حساب المشرف فقط.'
        );
        return;
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('تم إغلاق نافذة تسجيل الدخول قبل الإتمام.');
      } else {
        setErrorMsg('تعذر إتمام تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('يرجى إدخال اسم المستخدم (البريد الإلكتروني) وكلمة المرور.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInAdminWithPassword(trimmedEmail, password);
      if (!cred.user.emailVerified) {
        await signOutAdmin();
        setErrorMsg(
          'يرجى تأكيد البريد الإلكتروني أولاً من إعدادات Firebase أو استخدام زر تسجيل الدخول السريع بحساب Google.'
        );
        return;
      }
      const authorized = await verifyAdminAccess(cred.user);
      if (!authorized) {
        await signOutAdmin();
        setErrorMsg('هذا الحساب غير مصرح له بإضافة الطلاب. الدخول متاح لحساب المشرف فقط.');
        return;
      }
      setEmail('');
      setPassword('');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found'
      ) {
        setErrorMsg(
          'تسجيل الدخول بكلمة المرور غير مفعّل في Firebase Console بعد. يمكنك الدخول فوراً عبر زر Google أعلاه أو تفعيل مزوّد Email/Password من لوحة Firebase.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('بيانات الدخول غير صحيحة أو لم يتم إنشاء مستخدم بكلمة مرور بعد.');
      } else {
        setErrorMsg('تعذر التحقق من بيانات المشرف. جرّب الدخول السريع بحساب Google.');
      }
    } finally {
      setLoading(false);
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
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-login-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl relative"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة تسجيل الدخول"
              className="absolute top-5 left-5 w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2 mb-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                <Lock className="w-3.5 h-3.5" />
                <span>صلاحيات إدارة الدفعة</span>
              </div>
              <h2
                id="admin-login-title"
                className="text-xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight"
              >
                تسجيل دخول المشرف
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                التصفح متاح للجميع، بينما إضافة وتعديل بيانات الطلاب مقتصرة على المشرف فقط.
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>الدخول السريع بحساب المشرف Google</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              <span className="text-xs text-zinc-400 dark:text-zinc-500">أو باستخدام البريد وكلمة المرور</span>
              <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  اسم المستخدم / البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-email"
                    type="email"
                    dir="ltr"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="أدخل البريد الإلكتروني للمشرف"
                    className="w-full pr-9 pl-3 py-2.5 text-sm border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  كلمة المرور
                </label>
                <input
                  id="admin-password"
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 text-sm border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  required
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-lg p-3 leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {loading ? 'جارٍ التحقق...' : 'دخول المشرف'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
