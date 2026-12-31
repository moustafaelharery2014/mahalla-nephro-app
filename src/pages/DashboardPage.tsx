import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Building2,
  ChevronDown,
  ClipboardList,
  Clock,
  Search,
  Stethoscope,
  UserPlus
} from 'lucide-react';
import {
  subscribeActivePatients,
  subscribeInProgressConsults,
  subscribeShiftConsults
} from '../services/firestoreService';
import { AdmissionType, ConsultRecord, Patient } from '../types';
import { ADMISSION_TYPE_META, ORIGIN_META } from '../utils/constants';
import { useDepartment } from '../contexts/DepartmentContext';
import { getLabSeverity } from '../utils/numeric';
import { formatDateArabic } from '../utils/cairoTime';
import { mergeWardLists } from '../utils/wards';
import { AddPatientModal } from '../components/AddPatientModal';

export const DashboardPage: React.FC = () => {
  const { wards, currentShiftDate } = useDepartment();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [inProgressConsults, setInProgressConsults] = useState<ConsultRecord[]>([]);
  const [todayShiftConsults, setTodayShiftConsults] = useState<ConsultRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedWard, setSelectedWard] = useState<string>('ALL');
  const [selectedAdmissionType, setSelectedAdmissionType] = useState<AdmissionType | 'ALL'>('ALL');
  const [collapsedWards, setCollapsedWards] = useState<Record<string, boolean>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Load ONLY active patients & in-progress consults on startup (never archived patients)
  useEffect(() => {
    const unsubPatients = subscribeActivePatients(
      (list) => {
        setPatients(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubConsults = subscribeInProgressConsults((list) => {
      setInProgressConsults(list);
    });
    return () => {
      unsubPatients();
      unsubConsults();
    };
  }, []);

  // Live 8:00 AM Cairo shift counter for ER consults
  useEffect(() => {
    const unsubShift = subscribeShiftConsults(currentShiftDate, (list) => {
      setTodayShiftConsults(list);
    });
    return () => unsubShift();
  }, [currentShiftDate]);

  // Dynamic union of permanent configured department wards + unique wards on currently active patients.
  // Ad-hoc custom wards disappear automatically once all their active patients are archived.
  const dashboardWards = useMemo(
    () => mergeWardLists(wards, patients.map((p) => p.ward)),
    [wards, patients]
  );

  // Reset active ward filter if an ad-hoc custom ward disappeared after its last patient was archived
  useEffect(() => {
    if (selectedWard !== 'ALL' && !dashboardWards.includes(selectedWard)) {
      setSelectedWard('ALL');
    }
  }, [selectedWard, dashboardWards]);

  const erConsultsTodayCount = useMemo(
    () => todayShiftConsults.filter((c) => c.consultType === 'er').length,
    [todayShiftConsults]
  );

  const openErCount = useMemo(
    () => inProgressConsults.filter((c) => c.consultType === 'er').length,
    [inProgressConsults]
  );
  const openOtherCount = useMemo(
    () => inProgressConsults.filter((c) => c.consultType === 'other').length,
    [inProgressConsults]
  );

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (selectedWard !== 'ALL' && p.ward !== selectedWard) return false;
      if (selectedAdmissionType !== 'ALL' && p.admissionType !== selectedAdmissionType) return false;
      if (q) {
        const hay = `${p.name} ${p.provisionalDiagnosis} ${p.ward} ${p.bedOrRoom ?? ''} ${p.followUpType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [patients, search, selectedWard, selectedAdmissionType]);

  // Group filtered patients by Ward/ICU preserving configured ward order + active custom wards
  const groupedByWard = useMemo(() => {
    const allWardNames = mergeWardLists(
      dashboardWards,
      filteredPatients.map((p) => p.ward)
    );
    const groups: { ward: string; items: Patient[] }[] = [];
    for (const w of allWardNames) {
      const items = filteredPatients.filter((p) => p.ward === w);
      if (items.length > 0) {
        groups.push({ ward: w, items });
      }
    }
    return groups;
  }, [dashboardWards, filteredPatients]);

  const missingDailyProgressCount = useMemo(
    () => patients.filter((p) => p.lastProgressShiftDate !== currentShiftDate).length,
    [patients, currentShiftDate]
  );

  const toggleWardCollapse = (wardName: string) => {
    setCollapsedWards((prev) => ({ ...prev, [wardName]: !prev[wardName] }));
  };

  const severityChipClass = (sev: ReturnType<typeof getLabSeverity>) => {
    if (sev === 'critical')
      return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800 font-bold';
    if (sev === 'warning')
      return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 font-semibold';
    return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  };

  return (
    <div className="space-y-5">
      {/* Live Shift Counter & Quick Consult Bar */}
      <div className="rounded-3xl bg-gradient-to-l from-brand-800 via-brand-700 to-cyanaccent-700 text-white p-5 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-teal-100/90 font-semibold">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15">
                <Clock className="w-3.5 h-3.5" />
                شفت اليوم: <span className="ltr-num">{currentShiftDate}</span>
              </span>
              <span>•</span>
              <span>المرضى النشطون: {patients.length}</span>
              {missingDailyProgressCount > 0 && (
                <>
                  <span>•</span>
                  <span className="text-amber-200">
                    بانتظار متابعة اليوم: {missingDailyProgressCount}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              عروض الاستقبال اليوم (من 8 ص):{' '}
              <span className="ltr-num inline-block px-2.5 py-0.5 rounded-xl bg-white/20 backdrop-blur-sm">
                {erConsultsTodayCount}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/consults"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs sm:text-sm font-bold transition"
            >
              <ClipboardList className="w-4 h-4" />
              <span>جاري التقييم:</span>
              <span className="px-2 py-0.5 rounded-lg bg-white text-brand-800 text-xs font-extrabold">
                استقبال {openErCount} | أقسام {openOtherCount}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-brand-800 hover:bg-teal-50 text-xs sm:text-sm font-extrabold shadow-sm transition"
            >
              <UserPlus className="w-4 h-4" />
              إضافة مريض
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft space-y-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المريض أو التشخيص أو القسم أو الغرفة..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-10 pl-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        {/* Ward Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedWard('ALL')}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
              selectedWard === 'ALL'
                ? 'bg-brand-700 text-white border-brand-700'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-brand-400'
            }`}
          >
            كل الأقسام ({patients.length})
          </button>
          {dashboardWards.map((w) => {
            const count = patients.filter((p) => p.ward === w).length;
            const active = selectedWard === w;
            return (
              <button
                key={w}
                type="button"
                onClick={() => setSelectedWard(w)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  active
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-brand-400'
                }`}
              >
                {w} ({count})
              </button>
            );
          })}
        </div>

        {/* Admission Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedAdmissionType('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
              selectedAdmissionType === 'ALL'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-transparent'
                : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
            }`}
          >
            جميع أنواع الحجز
          </button>
          {(Object.keys(ADMISSION_TYPE_META) as AdmissionType[]).map((typeKey) => {
            const meta = ADMISSION_TYPE_META[typeKey];
            const active = selectedAdmissionType === typeKey;
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => setSelectedAdmissionType(typeKey)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                  active
                    ? `${meta.badgeClass} ring-2 ring-offset-1 ring-brand-500/40 dark:ring-offset-slate-900`
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Patients Grouped by Ward/ICU */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : groupedByWard.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400 flex items-center justify-center mx-auto">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            لا يوجد مرضى مطابقون حالياً
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            يمكنك إضافة مريض جديد مباشرة أو تحويل أحد عروض الاستقبال الجارية إلى حجز/متابعة.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByWard.map(({ ward, items }) => {
            const isCollapsed = !!collapsedWards[ward];
            return (
              <section
                key={ward}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleWardCollapse(ward)}
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-400 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </span>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {ward}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
                      {items.length}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
                      isCollapsed ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {!isCollapsed && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden border-t border-slate-200/70 dark:border-slate-800"
                    >
                      <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {items.map((patient) => {
                          const admMeta = ADMISSION_TYPE_META[patient.admissionType];
                          const origMeta = ORIGIN_META[patient.origin];
                          const needsTodayNote =
                            patient.lastProgressShiftDate !== currentShiftDate;

                          return (
                            <motion.div
                              key={patient.id}
                              whileHover={{ y: -2 }}
                              whileTap={{ scale: 0.99 }}
                              transition={{ duration: 0.14 }}
                            >
                              <Link
                                to={`/patients/${patient.id}`}
                                className="block h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 hover:border-brand-400 dark:hover:border-brand-600 hover:bg-white dark:hover:bg-slate-900 p-4 transition space-y-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <h3 className="font-extrabold text-slate-900 dark:text-white truncate text-base">
                                      {patient.name}
                                    </h3>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                      <span>
                                        {patient.age !== null ? `${patient.age} سنة` : 'العمر غير مسجل'}
                                      </span>
                                      <span>•</span>
                                      <span>{patient.sex === 'female' ? 'أنثى' : 'ذكر'}</span>
                                      <span>•</span>
                                      <span>دخول {formatDateArabic(patient.admissionDate)}</span>
                                    </div>
                                    {patient.bedOrRoom && (
                                      <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-950/50 border border-brand-200/70 dark:border-brand-800/70 text-[11px] font-bold text-brand-800 dark:text-brand-300">
                                        {patient.bedOrRoom}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Badges row */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${admMeta.badgeClass}`}
                                  >
                                    {admMeta.shortLabel}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${origMeta.badgeClass}`}
                                  >
                                    {origMeta.label}
                                  </span>
                                  {needsTodayNote && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/90 text-amber-900 border border-amber-300/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80">
                                      <Activity className="w-3 h-3" />
                                      لم تُسجل متابعة اليوم
                                    </span>
                                  )}
                                </div>

                                {patient.provisionalDiagnosis && (
                                  <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                    <span className="font-bold text-slate-500 dark:text-slate-400">
                                      التشخيص:{' '}
                                    </span>
                                    {patient.provisionalDiagnosis}
                                  </p>
                                )}

                                {/* Latest Key Labs Chips (LTR) */}
                                {patient.latestLabs && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1 ltr-field">
                                    {patient.latestLabs.cr !== undefined &&
                                      patient.latestLabs.cr !== null && (
                                        <span
                                          className={`px-2 py-0.5 rounded-lg text-[11px] border ${severityChipClass(
                                            getLabSeverity('cr', patient.latestLabs.cr)
                                          )}`}
                                        >
                                          Cr {patient.latestLabs.cr}
                                        </span>
                                      )}
                                    {patient.latestLabs.k !== undefined &&
                                      patient.latestLabs.k !== null && (
                                        <span
                                          className={`px-2 py-0.5 rounded-lg text-[11px] border ${severityChipClass(
                                            getLabSeverity('k', patient.latestLabs.k)
                                          )}`}
                                        >
                                          K {patient.latestLabs.k}
                                        </span>
                                      )}
                                    {patient.latestLabs.hb !== undefined &&
                                      patient.latestLabs.hb !== null && (
                                        <span
                                          className={`px-2 py-0.5 rounded-lg text-[11px] border ${severityChipClass(
                                            getLabSeverity('hb', patient.latestLabs.hb)
                                          )}`}
                                        >
                                          Hb {patient.latestLabs.hb}
                                        </span>
                                      )}
                                    {patient.latestLabs.hco3 !== undefined &&
                                      patient.latestLabs.hco3 !== null && (
                                        <span
                                          className={`px-2 py-0.5 rounded-lg text-[11px] border ${severityChipClass(
                                            getLabSeverity('hco3', patient.latestLabs.hco3)
                                          )}`}
                                        >
                                          HCO3 {patient.latestLabs.hco3}
                                        </span>
                                      )}
                                  </div>
                                )}
                              </Link>
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })}
        </div>
      )}

      <AddPatientModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
    </div>
  );
};
