import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Archive,
  ArrowRight,
  Calculator,
  FileText,
  FlaskConical,
  Pill,
  Printer,
  RotateCcw,
  Scan,
  Trash2
} from 'lucide-react';
import {
  archivePatient,
  hardDeletePatientAdmin,
  restoreArchivedPatient,
  subscribeDrugs,
  subscribeHdSessions,
  subscribeLabs,
  subscribePatientById,
  subscribeProgressNotes
} from '../services/firestoreService';
import {
  ArchiveOutcome,
  CalculatorPrefill,
  DrugRecord,
  HdSession,
  LabRecord,
  Patient,
  ProgressNote
} from '../types';
import { ADMISSION_TYPE_META, ARCHIVE_OUTCOMES, ORIGIN_META } from '../utils/constants';
import { useAuth } from '../contexts/AuthContext';
import { useDepartment } from '../contexts/DepartmentContext';
import { Modal } from '../components/Modal';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PatientDemographicsTab } from '../components/patient/PatientDemographicsTab';
import { PatientProgressTab } from '../components/patient/PatientProgressTab';
import { PatientDrugsTab } from '../components/patient/PatientDrugsTab';
import { PatientLabsTab } from '../components/patient/PatientLabsTab';
import { PatientRadiologyHdTab } from '../components/patient/PatientRadiologyHdTab';
import { PrintablePatientSheet } from '../components/patient/PrintablePatientSheet';

type PatientTab = 'demographics' | 'progress' | 'drugs' | 'labs' | 'radiology';

export const PatientDetailPage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { profile, isAdmin } = useAuth();
  const { wards } = useDepartment();

  const [activeTab, setActiveTab] = useState<PatientTab>('demographics');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [progressNotes, setProgressNotes] = useState<ProgressNote[]>([]);
  const [drugs, setDrugs] = useState<DrugRecord[]>([]);
  const [labs, setLabs] = useState<LabRecord[]>([]);
  const [hdSessions, setHdSessions] = useState<HdSession[]>([]);

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveOutcome, setArchiveOutcome] = useState<ArchiveOutcome>('خرج');
  const [archiveNotes, setArchiveNotes] = useState('');
  const [archiving, setArchiving] = useState(false);

  // Restore modal
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreWard, setRestoreWard] = useState(wards[0] ?? 'الداخلي');
  const [restoring, setRestoring] = useState(false);

  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!patientId) return;
    setLoading(true);
    const unsubPatient = subscribePatientById(
      patientId,
      (docData) => {
        setPatient(docData);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubProgress = subscribeProgressNotes(patientId, setProgressNotes);
    const unsubDrugs = subscribeDrugs(patientId, setDrugs);
    const unsubLabs = subscribeLabs(patientId, setLabs);
    const unsubHd = subscribeHdSessions(patientId, setHdSessions);

    return () => {
      unsubPatient();
      unsubProgress();
      unsubDrugs();
      unsubLabs();
      unsubHd();
    };
  }, [patientId]);

  // Build calculator prefill from patient's demographics + latest panel labs
  const calculatorPrefill = useMemo<CalculatorPrefill>(() => {
    if (!patient) return {};
    const latestPanel = labs.find((l) => l.recordType === 'panel');
    return {
      patientName: patient.name,
      age: patient.age !== null ? String(patient.age) : undefined,
      sex: patient.sex,
      cr: latestPanel?.cr || (patient.latestLabs?.cr !== undefined && patient.latestLabs?.cr !== null ? String(patient.latestLabs.cr) : undefined),
      ph: latestPanel?.ph || (patient.latestLabs?.ph !== undefined && patient.latestLabs?.ph !== null ? String(patient.latestLabs.ph) : undefined),
      pco2: latestPanel?.pco2 || (patient.latestLabs?.pco2 !== undefined && patient.latestLabs?.pco2 !== null ? String(patient.latestLabs.pco2) : undefined),
      hco3: latestPanel?.hco3 || (patient.latestLabs?.hco3 !== undefined && patient.latestLabs?.hco3 !== null ? String(patient.latestLabs.hco3) : undefined),
      na: latestPanel?.na || (patient.latestLabs?.na !== undefined && patient.latestLabs?.na !== null ? String(patient.latestLabs.na) : undefined),
      defaultTab: 'egfr'
    };
  }, [patient, labs]);

  const handleOpenCalculator = () => {
    navigate('/calculators', { state: { prefill: calculatorPrefill } });
  };

  const handleArchiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !profile || archiving) return;
    setArchiving(true);
    try {
      await archivePatient(patient.id, archiveOutcome, archiveNotes, profile.displayName);
      setArchiveModalOpen(false);
      setArchiveNotes('');
    } finally {
      setArchiving(false);
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !profile || restoring) return;
    setRestoring(true);
    try {
      await restoreArchivedPatient(patient.id, restoreWard, profile.displayName);
      setRestoreModalOpen(false);
    } finally {
      setRestoring(false);
    }
  };

  const handleHardDelete = async () => {
    if (!patient || !isAdmin || deleting) return;
    const confirmed = window.confirm(
      `حذف نهائي لملف المريض "${patient.name}" وجميع بياناته الفرعية؟ لا يمكن التراجع عن هذا الإجراء.`
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await hardDeletePatientAdmin(patient.id);
      navigate('/');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-3xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="h-14 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          لم يتم العثور على ملف المريض
        </h2>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-700 text-white text-sm font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لقائمة المرضى
        </Link>
      </div>
    );
  }

  const activeDrugsCount = drugs.filter((d) => d.status === 'active').length;

  const tabs: { id: PatientTab; label: string; count?: number; icon: React.ReactNode }[] = [
    { id: 'demographics', label: 'البيانات والتقييم', icon: <FileText className="w-4 h-4" /> },
    {
      id: 'progress',
      label: 'المتابعة اليومية',
      count: progressNotes.length,
      icon: <Activity className="w-4 h-4" />
    },
    {
      id: 'drugs',
      label: 'شيت الأدوية',
      count: activeDrugsCount,
      icon: <Pill className="w-4 h-4" />
    },
    {
      id: 'labs',
      label: 'المعامل والمزارع',
      count: labs.length,
      icon: <FlaskConical className="w-4 h-4" />
    },
    {
      id: 'radiology',
      label: 'الأشعات والغسيل',
      count: hdSessions.length,
      icon: <Scan className="w-4 h-4" />
    }
  ];

  const admMeta = ADMISSION_TYPE_META[patient.admissionType];
  const origMeta = ORIGIN_META[patient.origin];

  return (
    <>
      <div className="no-print space-y-4">
        {/* Patient Header Card */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-soft space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  to={patient.status === 'archived' ? '/archive' : '/'}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0"
                  aria-label="رجوع"
                >
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
                    {patient.name}
                  </h1>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span>{patient.age !== null ? `${patient.age} سنة` : 'العمر غير مسجل'}</span>
                    <span>•</span>
                    <span>{patient.sex === 'female' ? 'أنثى' : 'ذكر'}</span>
                    <span>•</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {patient.ward}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${admMeta.badgeClass}`}
                >
                  {admMeta.label}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${origMeta.badgeClass}`}
                >
                  {origMeta.label}
                </span>
                {patient.status === 'archived' && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    مؤرشف: {patient.archiveOutcome || 'مغلق'}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition"
              >
                <Printer className="w-4 h-4" />
                تصدير / طباعة PDF
              </button>

              <button
                type="button"
                onClick={handleOpenCalculator}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 text-brand-800 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/60 text-xs font-bold transition"
              >
                <Calculator className="w-4 h-4" />
                حساب سريع (eGFR / ABG / بيكارب)
              </button>

              {patient.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => setArchiveModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-bold transition"
                >
                  <Archive className="w-4 h-4" />
                  نقل للأرشيف
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRestoreWard(patient.ward || wards[0] || 'الداخلي');
                    setRestoreModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-bold transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  إعادة للقسم النشط
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleHardDelete}
                  title="حذف نهائي (أدمن فقط)"
                  className="p-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Animated 5-Tab Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative shrink-0 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                  active
                    ? 'text-brand-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="patient-tab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800 shadow-soft border border-slate-200/70 dark:border-slate-700"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {t.icon}
                  <span>{t.label}</span>
                  {t.count !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
                      {t.count}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <ErrorBoundary sectionName="ملف المريض">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === 'demographics' && <PatientDemographicsTab patient={patient} />}
            {activeTab === 'progress' && (
              <PatientProgressTab patientId={patient.id} notes={progressNotes} />
            )}
            {activeTab === 'drugs' && (
              <PatientDrugsTab patientId={patient.id} drugs={drugs} />
            )}
            {activeTab === 'labs' && <PatientLabsTab patientId={patient.id} labs={labs} />}
            {activeTab === 'radiology' && (
              <PatientRadiologyHdTab patient={patient} hdSessions={hdSessions} />
            )}
          </motion.div>
        </ErrorBoundary>

        {/* Move to Archive Modal */}
        <Modal
          open={archiveModalOpen}
          onClose={() => setArchiveModalOpen(false)}
          title="نقل المريض إلى الأرشيف"
          subtitle={`سيتم نقل ملف "${patient.name}" إلى الأرشيف ولن يظهر في القائمة النشطة.`}
        >
          <form onSubmit={handleArchiveSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نتيجة الحالة (Outcome)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {ARCHIVE_OUTCOMES.map((out) => (
                  <button
                    key={out}
                    type="button"
                    onClick={() => setArchiveOutcome(out)}
                    className={`py-2.5 px-3 rounded-xl border text-sm font-bold transition ${
                      archiveOutcome === out
                        ? 'bg-brand-700 text-white border-brand-700'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {out}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                ملخص الخروج / ملاحظات الأرشفة (اختياري)
              </label>
              <textarea
                rows={3}
                value={archiveNotes}
                onChange={(e) => setArchiveNotes(e.target.value)}
                placeholder="مثال: تحسن وظائف الكلى وخروج على متابعة بالعيادة الخارجية..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setArchiveModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={archiving}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {archiving ? 'جاري النقل...' : 'تأكيد النقل للأرشيف'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Restore from Archive Modal */}
        <Modal
          open={restoreModalOpen}
          onClose={() => setRestoreModalOpen(false)}
          title="إعادة المريض للقسم النشط"
        >
          <form onSubmit={handleRestoreSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                اختر القسم / العناية
              </label>
              <select
                value={restoreWard}
                onChange={(e) => setRestoreWard(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-bold"
              >
                {wards.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={restoring}
                className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
              >
                {restoring ? 'جاري الاستعادة...' : 'تأكيد الاستعادة'}
              </button>
            </div>
          </form>
        </Modal>
      </div>

      {/* Native Printable 4-Section Department Sheet (visible only in @media print) */}
      <PrintablePatientSheet
        patient={patient}
        progressNotes={progressNotes}
        drugs={drugs}
        labs={labs}
        hdSessions={hdSessions}
      />
    </>
  );
};
