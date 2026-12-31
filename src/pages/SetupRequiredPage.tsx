import React from 'react';
import { AlertTriangle, KeyRound, Server } from 'lucide-react';
import { KidneyEmblem } from '../components/KidneyEmblem';
import { missingFirebaseEnvVars, REQUIRED_FIREBASE_ENV_KEYS } from '../services/firebase';

export const SetupRequiredPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="max-w-xl w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3.5">
          <KidneyEmblem className="w-14 h-14" />
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              قسم الكلى مستشفى المحلة العام
            </h1>
            <p className="text-xs sm:text-sm text-brand-700 dark:text-brand-400 font-semibold">
              مطلوب استكمال إعدادات الربط بقاعدة البيانات (Firebase)
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
            التطبيق يعمل بنجاح لكن لم يتم العثور على متغيرات بيئة Firebase المطلوبة. يرجى إضافتها
            في ملف <code className="ltr-field font-bold">.env</code> محلياً أو في إعدادات{' '}
            <strong className="font-bold">Environment Variables</strong> على منصة الاستضافة (Vercel)
            ثم إعادة البناء.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            <KeyRound className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            المتغيرات المطلوبة (راجع ملف <span className="ltr-field">.env.example</span>):
          </div>
          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-1.5 ltr-field text-xs overflow-x-auto">
            {REQUIRED_FIREBASE_ENV_KEYS.map((key) => {
              const missing = missingFirebaseEnvVars.includes(key);
              return (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className={missing ? 'text-amber-300 font-semibold' : 'text-emerald-300'}>
                    {key}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      missing
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {missing ? 'MISSING' : 'SET'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
            <Server className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            خطوات التفعيل السريعة في Firebase Console:
          </div>
          <ol className="list-decimal list-inside space-y-1">
            <li>تفعيل Authentication بطريقة Email/Password (يستخدم التطبيق اسم المستخدم داخلياً).</li>
            <li>إنشاء Cloud Firestore ونشر قواعد الأمان من ملف <span className="ltr-field font-semibold">firestore.rules</span>.</li>
            <li>إنشاء أول حساب من شاشة التسجيل، ثم ترقيته من Firestore إلى <span className="ltr-field font-semibold">role: &quot;admin&quot;</span> و <span className="ltr-field font-semibold">status: &quot;approved&quot;</span>.</li>
          </ol>
        </div>
      </div>
    </div>
  );
};
