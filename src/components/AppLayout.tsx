import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  BarChart3,
  BellRing,
  Calculator,
  ClipboardList,
  Contrast,
  LogOut,
  ShieldCheck,
  Sun,
  Users,
  WifiOff,
  X
} from 'lucide-react';
import { KidneyEmblem } from './KidneyEmblem';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { subscribePendingUsers } from '../services/firestoreService';

export const AppLayout: React.FC = () => {
  const { profile, isAdmin, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Admin live pending registration badge + real-time toast banner
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingToast, setPendingToast] = useState<{ uid: string; displayName: string } | null>(
    null
  );
  const initializedPendingRef = useRef(false);
  const seenPendingUidsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (!isAdmin) {
      setPendingCount(0);
      setPendingToast(null);
      initializedPendingRef.current = false;
      seenPendingUidsRef.current = new Set();
      return;
    }

    const unsub = subscribePendingUsers((pendingList) => {
      setPendingCount(pendingList.length);

      if (!initializedPendingRef.current) {
        // Initial load: record existing pending users without firing a false toast
        seenPendingUidsRef.current = new Set(pendingList.map((u) => u.uid));
        initializedPendingRef.current = true;
        return;
      }

      // Check for newly arrived pending registrations in real time
      const newlyArrived = pendingList.find((u) => !seenPendingUidsRef.current.has(u.uid));
      for (const u of pendingList) {
        seenPendingUidsRef.current.add(u.uid);
      }

      if (newlyArrived) {
        setPendingToast({
          uid: newlyArrived.uid,
          displayName: newlyArrived.displayName || newlyArrived.username
        });
        if (toastTimerRef.current) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setPendingToast(null);
        }, 10_000);
      }
    });

    return () => {
      unsub();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [isAdmin]);

  /**
   * Native Android-like top-level tab navigation:
   * - Never stacks endless tab-switch history entries.
   * - From Home (`/`), opening a secondary tab pushes once (`[/, /tab]`).
   * - Switching between secondary tabs replaces the current entry (`[/, /newTab]`),
   *   so pressing hardware Back ALWAYS returns directly to Home (`/`).
   * - Pressing Back on Home (`/`) with no open modals exits naturally.
   */
  const handleTabNavigate = (targetPath: string) => {
    if (location.pathname === targetPath) return;

    const state = location.state as { fromRoot?: boolean } | null;

    if (targetPath === '/') {
      if (state?.fromRoot) {
        navigate(-1);
      } else {
        navigate('/', { replace: true });
      }
      return;
    }

    if (location.pathname === '/') {
      navigate(targetPath, { state: { fromRoot: true } });
    } else {
      navigate(targetPath, { replace: true, state: { fromRoot: true } });
    }
  };

  const navItems = [
    { to: '/', label: 'المرضى', icon: <Users className="w-5 h-5" />, end: true, badge: 0 },
    { to: '/consults', label: 'العروض', icon: <ClipboardList className="w-5 h-5" />, badge: 0 },
    { to: '/calculators', label: 'الحاسبات', icon: <Calculator className="w-5 h-5" />, badge: 0 },
    { to: '/stats', label: 'الإحصائيات', icon: <BarChart3 className="w-5 h-5" />, badge: 0 },
    { to: '/archive', label: 'الأرشيف', icon: <Archive className="w-5 h-5" />, badge: 0 },
    ...(isAdmin
      ? [
          {
            to: '/admin',
            label: 'إدارة القسم',
            icon: <ShieldCheck className="w-5 h-5" />,
            badge: pendingCount
          }
        ]
      : [])
  ];

  const isNavItemActive = (item: { to: string; end?: boolean }) => {
    if (item.end) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Admin Real-Time Pending Registration Toast Banner */}
      <AnimatePresence>
        {pendingToast && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.2 }}
            className="no-print fixed top-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 max-w-md w-auto sm:w-full"
          >
            <div className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white border border-rose-500/60 shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setPendingToast(null);
                  handleTabNavigate('/admin');
                }}
                className="flex items-center gap-2.5 text-right min-w-0 flex-1"
              >
                <span className="w-8 h-8 rounded-xl bg-rose-600/90 text-white flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    طلب انضمام جديد: {pendingToast.displayName}
                  </div>
                  <div className="text-[11px] text-rose-200 font-semibold">
                    اضغط للانتقال إلى إدارة القسم ومراجعة الطلب
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPendingToast(null)}
                aria-label="إغلاق الإشعار"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 safe-top">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleTabNavigate('/')}
            className="flex items-center gap-2.5 min-w-0 text-right"
          >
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
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-950/80 p-1 rounded-2xl border border-slate-200/70 dark:border-slate-800">
            {navItems.map((item) => {
              const active = isNavItemActive(item);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleTabNavigate(item.to)}
                  className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ltr-num inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none shadow-sm">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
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
          {navItems.map((item) => {
            const active = isNavItemActive(item);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleTabNavigate(item.to)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-bold transition ${
                  active
                    ? 'text-brand-700 dark:text-brand-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  {item.icon}
                  {item.badge > 0 && (
                    <span className="ltr-num absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
