import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Contrast, Lock, LogIn, Sun, User, UserPlus } from 'lucide-react';
import { KidneyEmblem } from '../components/KidneyEmblem';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

type AuthMode = 'login' | 'signup';

export const AuthPage: React.FC = () => {
  const { signInWithUsername, signUpWithUsername } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithUsername(username, password);
      } else {
        await signUpWithUsername(displayName, username, password);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50/70 via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 flex flex-col justify-center items-center p-4 safe-top safe-bottom">
      <div className="fixed top-4 left-4 safe-top">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="تبديل المظهر"
          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 shadow-soft hover:border-brand-500 transition"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Contrast className="w-4 h-4" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card p-6 sm:p-8 space-y-6"
      >
        {/* Department Emblem & Title */}
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <KidneyEmblem size={64} className="drop-shadow-sm" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              قسم الكلى مستشفى المحلة العام
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              النظام الإكلينيكي لمتابعة مرضى القسم والعنايات وعروض الاستقبال
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
          {(
            [
              { id: 'login', label: 'تسجيل الدخول', icon: <LogIn className="w-4 h-4" /> },
              { id: 'signup', label: 'طلب انضمام جديد', icon: <UserPlus className="w-4 h-4" /> }
            ] as const
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setError(null);
                }}
                className={`relative py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                  active
                    ? 'text-brand-800 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="auth-tab-bg"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200/70 dark:border-slate-700"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center gap-1.5">
                  {item.icon}
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                الاسم الطبي (بالعربية)
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="مثال: د. محمد سالم"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              اسم المستخدم (حروف إنجليزية وأرقام فقط)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                placeholder="dr_mohamed"
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-3.5 pr-10 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            {mode === 'signup' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                حروف إنجليزية صغيرة/كبيرة وأرقام وشرطة سفلية (_) فقط بدون مسافات.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-3.5 pr-10 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm shadow-soft transition flex items-center justify-center gap-2"
          >
            {submitting
              ? 'جاري التنفيذ...'
              : mode === 'login'
              ? 'دخول إلى القسم'
              : 'إرسال طلب الانضمام'}
          </button>
        </form>

        <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
          مخصص لأطباء قسم الكلى بمستشفى المحلة العام فقط. تخضع الحسابات الجديدة لموافقة إدارة القسم.
        </p>
      </motion.div>
    </div>
  );
};
