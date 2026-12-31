import React from 'react';
import { motion } from 'framer-motion';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';
import { KidneyEmblem } from '../components/KidneyEmblem';
import { useAuth } from '../contexts/AuthContext';

export const PendingApprovalPage: React.FC = () => {
  const { profile, signOut } = useAuth();
  const status = profile?.status ?? 'pending';

  const isDisabledOrRejected = status === 'disabled' || status === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 safe-top safe-bottom">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card p-7 text-center space-y-5"
      >
        <div className="flex justify-center">
          <KidneyEmblem className="w-24 h-24 shadow-md" />
        </div>

        <div
          className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
            isDisabledOrRejected
              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
          }`}
        >
          {isDisabledOrRejected ? (
            <ShieldAlert className="w-6 h-6" />
          ) : (
            <Clock className="w-6 h-6" />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            {isDisabledOrRejected
              ? status === 'rejected'
                ? 'تم رفض طلب الانضمام'
                : 'الحساب معطّل حالياً'
              : 'في انتظار موافقة إدارة القسم'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isDisabledOrRejected
              ? 'لا يمكنك الوصول لبيانات القسم حالياً. يرجى التواصل مع إدارة قسم الكلى لتفعيل الحساب.'
              : 'تم إرسال طلب انضمامك، وفي انتظار موافقة إدارة القسم'}
          </p>
        </div>

        {profile && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-100">{profile.displayName}</div>
            <div className="ltr-field text-center text-slate-500 dark:text-slate-400">
              @{profile.username}
            </div>
          </div>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">
          سيتم فتح التطبيق تلقائياً فور قيام إدارة القسم بقبول طلبك.
        </p>

        <button
          type="button"
          onClick={() => signOut()}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-sm transition"
        >
          <LogOut className="w-4 h-4" />
          تسجيل الخروج
        </button>
      </motion.div>
    </div>
  );
};
