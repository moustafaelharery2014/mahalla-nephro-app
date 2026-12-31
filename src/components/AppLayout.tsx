import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Calculator,
  ClipboardList,
  Contrast,
  LogOut,
  ShieldCheck,
  Sun,
  Users,
  WifiOff
} from 'lucide-react';
import { KidneyEmblem } from './KidneyEmblem';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

export const AppLayout: React.FC = () => {
  const { profile, isAdmin, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const navItems = [
    { to: '/', label: 'المرضى', icon: <Users className="w-5 h-5" />, end: true },
    { to: '/consults', label: 'العروض', icon: <ClipboardList className="w-5 h-5" /> },
    { to: '/calculators', label: 'الحاسبات', icon: <Calculator className="w-5 h-5" /> },
    { to: '/stats', label: 'الإحصائيات', icon: <BarChart3 className="w-5 h-5" /> },
    { to: '/archive', label: 'الأرشيف', icon: <Archive className="w-5 h-5" /> },
    ...(isAdmin
      ? [{ to: '/admin', label: 'إدارة القسم', icon: <ShieldCheck className="w-5 h-5" /> }]
      : [])
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 safe-top">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
          <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
            <KidneyEmblem className="w-10 h-10 sm:w-11 sm:h-11" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                قسم الكلى مستشفى المحلة العام
              </div>
              <div className="text-[11px] font-semibold text-brand-700 dark:text-brand-400 truncate">
                {profile?.displayName}
                {isAdmin && ' • إدارة القسم'}
              </div>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-950/80 p-1 rounded-2xl border border-slate-200/70 dark:border-slate-800">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Utility Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <span
                title="وضع العمل بدون إنترنت — سيتم المزامنة تلقائياً عند عودة الشبكة"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">أوفلاين</span>
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Contrast className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => signOut()}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-5 pb-nav-safe lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile / Tablet Bottom Navigation with iOS Safe Area */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 safe-bottom">
        <div
          className="grid h-16 px-1"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-bold transition ${
                  isActive
                    ? 'text-brand-700 dark:text-brand-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              {item.icon}
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
