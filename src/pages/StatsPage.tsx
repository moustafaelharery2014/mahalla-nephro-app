import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Building2, Calendar, ClipboardList, Siren } from 'lucide-react';
import { fetchConsultsForMonth } from '../services/firestoreService';
import { ConsultRecord } from '../types';
import { getCairoMonthString } from '../utils/cairoTime';

export const StatsPage: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCairoMonthString());
  const [consults, setConsults] = useState<ConsultRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchConsultsForMonth(selectedMonth)
      .then((list) => {
        if (active) setConsults(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMonth]);

  const stats = useMemo(() => {
    const total = consults.length;
    const erTotal = consults.filter((c) => c.consultType === 'er').length;
    const otherTotal = consults.filter((c) => c.consultType === 'other').length;

    const primaryCount = consults.filter(
      (c) => c.status === 'converted' && c.convertedAdmissionType === 'primary'
    ).length;
    const coAdmissionCount = consults.filter(
      (c) => c.status === 'converted' && c.convertedAdmissionType === 'co_admission'
    ).length;
    const consultFuCount = consults.filter(
      (c) => c.status === 'converted' && c.convertedAdmissionType === 'consult_followup'
    ).length;
    const closedCount = consults.filter((c) => c.status === 'closed').length;
    const inProgressCount = consults.filter((c) => c.status === 'in_progress').length;

    const wardCounts: Record<string, number> = {};
    for (const c of consults) {
      if (c.status === 'converted' && c.convertedWard) {
        wardCounts[c.convertedWard] = (wardCounts[c.convertedWard] ?? 0) + 1;
      }
    }
    const wardDistribution = Object.entries(wardCounts)
      .map(([ward, count]) => ({ ward, count }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      erTotal,
      otherTotal,
      primaryCount,
      coAdmissionCount,
      consultFuCount,
      closedCount,
      inProgressCount,
      wardDistribution,
      totalConverted: primaryCount + coAdmissionCount + consultFuCount
    };
  }, [consults]);

  const breakdownRows = [
    { label: 'حجز أساسي (Primary)', count: stats.primaryCount, color: 'bg-teal-600' },
    { label: 'حجز مشترك (Co-admission)', count: stats.coAdmissionCount, color: 'bg-sky-600' },
    { label: 'متابعة عرض (Consult FU)', count: stats.consultFuCount, color: 'bg-amber-500' },
    { label: 'إنهاء العرض / خروج (Closed)', count: stats.closedCount, color: 'bg-slate-500' },
    { label: 'جاري التقييم حالياً', count: stats.inProgressCount, color: 'bg-cyan-500' }
  ];

  const pct = (count: number, total: number) =>
    total > 0 ? Math.round((count / total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-brand-700 dark:text-brand-400" />
            الإحصائيات الشهرية للعروض والحجز
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            تُحتسب كل حالة وفق تاريخ الشفت الخاص بها (نظام الـ 8 صباحاً بتوقيت القاهرة).
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 shadow-soft">
          <Calendar className="w-4 h-4 text-brand-700 dark:text-brand-400" />
          <input
            type="month"
            dir="ltr"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="ltr-field bg-transparent text-sm font-bold text-slate-800 dark:text-slate-100 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  إجمالي عروض الاستقبال (ER)
                </span>
                <span className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <Siren className="w-5 h-5" />
                </span>
              </div>
              <div className="ltr-num text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {stats.erTotal}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  إجمالي عروض الأقسام الأخرى
                </span>
                <span className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" />
                </span>
              </div>
              <div className="ltr-num text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {stats.otherTotal}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-l from-brand-700 to-cyanaccent-600 text-white p-5 shadow-soft">
              <div className="text-xs font-bold text-teal-100">إجمالي العروض خلال الشهر</div>
              <div className="ltr-num text-3xl font-extrabold mt-2">{stats.total}</div>
              <div className="text-xs text-teal-100/90 mt-1">
                تم تحويل {stats.totalConverted} حالة للحجز/المتابعة ({pct(stats.totalConverted, stats.total)}%)
              </div>
            </div>
          </div>

          {/* Conversion Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
              <h2 className="font-bold text-slate-900 dark:text-white">
                توزيع قرارات العروض (Conversion Breakdown)
              </h2>

              {stats.total === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  لا توجد عروض مسجلة في هذا الشهر.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {breakdownRows.map((row) => {
                    const percent = pct(row.count, stats.total);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                          <span className="text-slate-700 dark:text-slate-200">{row.label}</span>
                          <span className="ltr-num text-slate-600 dark:text-slate-300">
                            {row.count} ({percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className={`h-full rounded-full ${row.color}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Ward Distribution */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
              <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-700 dark:text-brand-400" />
                توزيع الحالات المحوّلة حسب القسم / العناية
              </h2>

              {stats.wardDistribution.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  لا توجد حالات محوّلة لأقسام أو عنايات في هذا الشهر بعد.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {stats.wardDistribution.map((item) => {
                    const percent = pct(item.count, stats.totalConverted);
                    return (
                      <div key={item.ward} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                          <span className="text-slate-700 dark:text-slate-200">{item.ward}</span>
                          <span className="ltr-num text-brand-700 dark:text-brand-400">
                            {item.count} ({percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className="h-full rounded-full bg-gradient-to-l from-brand-600 to-cyanaccent-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
