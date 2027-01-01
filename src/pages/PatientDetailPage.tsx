import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Archive,
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  ChevronDown,
  Droplets,
  FileText,
  FlaskConical,
  Microscope,
  Pencil,
  Pill,
  Printer,
  RefreshCw,
  RotateCcw,
  Scan,
  ScanLine,
  Trash2
} from 'lucide-react';
import {
  archivePatient,
  fetchCulturesOnce,
  fetchDrugsOnce,
  fetchHdSessionsOnce,
  fetchImagingRecordsOnce,
  fetchLabsOnce,
  fetchPatientByIdOnce,
  fetchProgressNotesOnce,
  hardDeletePatientAdmin,
  restoreArchivedPatient
} from '../services/firestoreService';
import {
  ArchiveOutcome,
  CalculatorPrefill,
  CultureRecord,
  DrugRecord,
  HdSession,
  ImagingRecord,
  LabRecord,
  Patient,
  ProgressNote
} from '../types';
import { ADMISSION_TYPE_META, ARCHIVE_OUTCOMES, ORIGIN_META } from '../utils/constants';
import { formatDateArabic, formatTimestampCairo } from '../utils/cairoTime';
import { formatVitalDisplay } from '../utils/vitals';
import { mergeWardLists, resolveWardSelection } from '../utils/wards';
import { useAuth } from '../contexts/AuthContext';
import { useAppData } from '../contexts/AppDataContext';
import { Modal } from '../components/Modal';
import { WardSelector } from '../components/WardSelector';
import { ErrorBoundary } from '../components/ErrorBoundary';
import {
  ComplaintTagsPills,
  DclAlertBadge,
  PmhTagsPills
} from '../components/ClinicalChecklists';
import { EditPatientModal } from '../components/patient/EditPatientModal';
import { TransferWardModal } from '../components/patient/TransferWardModal';
import { TransferHistoryTimeline } from '../components/patient/TransferHistoryTimeline';
import { PatientProgressTab } from '../components/patient/PatientProgressTab';
import { PatientLabsTab } from '../components/patient/PatientLabsTab';
import { PatientDrugsTab } from '../components/patient/PatientDrugsTab';
import { PatientCulturesTab } from '../components/patient/PatientCulturesTab';
import { PatientImagingTab } from '../components/patient/PatientImagingTab';
import { PatientHdTab } from '../components/patient/PatientHdTab';
import { PrintablePatientSheet } from '../components/patient/PrintablePatientSheet';

type PatientTab = 'progress' | 'labs' | 'drugs' | 'cultures' | 'imaging' | 'hd';

const ALL_TABS: PatientTab[] = ['progress', 'labs', 'drugs', 'cultures', 'imaging', 'hd'];

const INITIAL_TAB_FLAGS: Record<PatientTab, boolean> = {
  progress: false,
  labs: false,
  drugs: false,
  cultures: false,
  imaging: false,
  hd: false
};

export const PatientDetailPage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, isAdmin } = useAuth();
  const {
    availableWards,
    activePatients,
    activePatientsLoading,
    archivePatients,
    invalidateArchiveCache,
    removeArchivedPatientLocally
  } = useAppData();

  const [activeTab, setActiveTab] = useState<PatientTab>('progress');
  const [assessmentExpanded, setAssessmentExpanded] = useState(false);

  // Patient header: resolved from AppDataContext (0 reads for active/cached archived) or one-time getDoc
  const activePatientMatch = useMemo(
    () => (patientId ? activePatients.find((p) => p.id === patientId) ?? null : null),
    [activePatients, patientId]
  );
  const cachedArchiveMatch = useMemo(
    () => (patientId ? archivePatients.find((p) => p.id === patientId) ?? null : null),
    [archivePatients, patientId]
  );

  const [fetchedPatient, setFetchedPatient] = useState<Patient | null>(null);
  const [fetchingPatient, setFetchingPatient] = useState(false);
  const [patientLookupDone, setPatientLookupDone] = useState(false);

  const patient = activePatientMatch ?? fetchedPatient ?? cachedArchiveMatch;

  // Lazy-loaded subcollection states (fetched ONCE via getDocs per tab, 0 reads on re-switching)
  const [progressNotes, setProgressNotes] = useState<ProgressNote[]>([]);
  const [labs, setLabs] = useState<LabRecord[]>([]);
  const [drugs, setDrugs] = useState<DrugRecord[]>([]);
  const [cultures, setCultures] = useState<CultureRecord[]>([]);
  const [imagingStudies, setImagingStudies] = useState<ImagingRecord[]>([]);
  const [hdSessions, setHdSessions] = useState<HdSession[]>([]);

  const [loadedTabs, setLoadedTabs] = useState<Record<PatientTab, boolean>>(INITIAL_TAB_FLAGS);
  const [loadingTabs, setLoadingTabs] = useState<Record<PatientTab, boolean>>(INITIAL_TAB_FLAGS);
  const loadedTabsRef = useRef<Record<PatientTab, boolean>>(INITIAL_TAB_FLAGS);
  const inFlightTabsRef = useRef<Partial<Record<PatientTab, Promise<void>>>>({});

  const [preparingPrint, setPreparingPrint] = useState(false);
  const [refreshingActiveTab, setRefreshingActiveTab] = useState(false);

  // Header modals: Edit Patient Info & Ward Transfer
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveOutcome, setArchiveOutcome] = useState<ArchiveOutcome>('خرج');
  const [archiveNotes, setArchiveNotes] = useState('');
  const [archiving, setArchiving] = useState(false);

  // Restore modal
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreWardOption, setRestoreWardOption] = useState(availableWards[0] ?? 'الداخلي');
  const [restoreCustomWard, setRestoreCustomWard] = useState('');
  const [restoreBedOrRoom, setRestoreBedOrRoom] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [deleting, setDeleting] = useState(false);

  // Reset per-patient caches when navigating to a different patientId
  useEffect(() => {
    setProgressNotes([]);
    setLabs([]);
    setDrugs([]);
    setCultures([]);
    setImagingStudies([]);
    setHdSessions([]);
    setLoadedTabs(INITIAL_TAB_FLAGS);
    setLoadingTabs(INITIAL_TAB_FLAGS);
    loadedTabsRef.current = { ...INITIAL_TAB_FLAGS };
    inFlightTabsRef.current = {};
    setFetchedPatient(null);
    setPatientLookupDone(false);
    setActiveTab('progress');
  }, [patientId]);

  // One-time getDoc ONLY if patient is not already in AppDataContext activePatients / archive cache
  const refreshPatientHeaderOnce = useCallback(async () => {
    if (!patientId) return;
    setFetchingPatient(true);
    try {
      const docData = await fetchPatientByIdOnce(patientId);
      setFetchedPatient(docData);
    } finally {
      setFetchingPatient(false);
      setPatientLookupDone(true);
    }
  }, [patientId]);

  useEffect(() => {
    if (!patientId) return;
    if (activePatientMatch || cachedArchiveMatch) {
      setPatientLookupDone(true);
      return;
    }
    if (activePatientsLoading) return;
    if (patientLookupDone) return;
    refreshPatientHeaderOnce();
  }, [
    patientId,
    activePatientMatch,
    cachedArchiveMatch,
    activePatientsLoading,
    patientLookupDone,
    refreshPatientHeaderOnce
  ]);

  // Lazy one-time subcollection loader (zero onSnapshot listeners!)
  const loadTabData = useCallback(
    async (tab: PatientTab, force = false): Promise<void> => {
      if (!patientId) return;
      if (!force && loadedTabsRef.current[tab]) return;
      if (!force && inFlightTabsRef.current[tab]) {
        await inFlightTabsRef.current[tab];
        return;
      }

      setLoadingTabs((prev) => ({ ...prev, [tab]: true }));

      const promise = (async () => {
        try {
          switch (tab) {
            case 'progress': {
              const data = await fetchProgressNotesOnce(patientId);
              setProgressNotes(data);
              break;
            }
            case 'labs': {
              const data = await fetchLabsOnce(patientId);
              setLabs(data);
              break;
            }
            case 'drugs': {
              const data = await fetchDrugsOnce(patientId);
              setDrugs(data);
              break;
            }
            case 'cultures': {
              const data = await fetchCulturesOnce(patientId);
              setCultures(data);
              break;
            }
            case 'imaging': {
              const data = await fetchImagingRecordsOnce(patientId);
              setImagingStudies(data);
              break;
            }
            case 'hd': {
              const data = await fetchHdSessionsOnce(patientId);
              setHdSessions(data);
              break;
            }
          }
          loadedTabsRef.current = { ...loadedTabsRef.current, [tab]: true };
          setLoadedTabs((prev) => ({ ...prev, [tab]: true }));
        } finally {
          setLoadingTabs((prev) => ({ ...prev, [tab]: false }));
          delete inFlightTabsRef.current[tab];
        }
      })();

      inFlightTabsRef.current[tab] = promise;
      await promise;
    },
    [patientId]
  );

  // Lazy-load ONLY the currently active tab on first visit (never loads unloaded tabs)
  useEffect(() => {
    if (!patientId || !patient) return;
    loadTabData(activeTab, false);
  }, [patientId, patient, activeTab, loadTabData]);

  const handleManualRefreshTab = async () => {
    if (refreshingActiveTab) return;
    setRefreshingActiveTab(true);
    try {
      const tasks: Promise<void>[] = [loadTabData(activeTab, true)];
      if (!activePatientMatch) {
        tasks.push(refreshPatientHeaderOnce());
      }
      await Promise.all(tasks);
    } finally {
      setRefreshingActiveTab(false);
    }
  };

  // On Print PDF: load any remaining unloaded subcollections once in parallel, then print
  const handlePrintPdf = async () => {
    if (preparingPrint) return;
    const unloaded = ALL_TABS.filter((t) => !loadedTabsRef.current[t]);
    if (unloaded.length > 0) {
      setPreparingPrint(true);
      try {
        await Promise.all(unloaded.map((t) => loadTabData(t, false)));
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
      } finally {
        setPreparingPrint(false);
      }
    }
    window.print();
  };

  const restoreWardOptions = useMemo(
    () => mergeWardLists(availableWards, patient ? [patient.ward] : []),
    [availableWards, patient]
  );

  const legacyCultureLabs = useMemo(
    () => labs.filter((l) => l.recordType === 'culture'),
    [labs]
  );

  const labsTabCount = useMemo(
    () => labs.filter((l) => l.recordType !== 'culture').length,
    [labs]
  );

  // Calculator prefill works immediately from patient.latestLabs (0 extra reads!) and loaded tabs
  const calculatorPrefill = useMemo<CalculatorPrefill>(() => {
    if (!patient) return {};
    const panelLabs = labs.filter((l) => l.recordType === 'panel');
    const latestLabVal = (field: 'cr' | 'urea' | 'rbs' | 'ph' | 'pco2' | 'hco3' | 'na' | 'ca') => {
      const fromPanel = panelLabs.find((l) => l[field]?.trim())?.[field]?.trim();
      if (fromPanel) return fromPanel;
      if (field === 'ca') {
        for (const l of panelLabs) {
          if (!l.customLabs) continue;
          const match = Object.entries(l.customLabs).find(
            ([k, v]) => /^ca$/i.test(k.trim()) && v.trim()
          );
          if (match) return match[1].trim();
        }
      }
      const snapVal = patient.latestLabs?.[field];
      return snapVal !== undefined && snapVal !== null ? String(snapVal) : undefined;
    };

    const latestAlb = (() => {
      for (const l of panelLabs) {
        if (!l.customLabs) continue;
        const match = Object.entries(l.customLabs).find(
          ([k, v]) => /^(alb|albumin)$/i.test(k.trim()) && v.trim()
        );
        if (match) return match[1].trim();
      }
      const snapVal = patient.latestLabs?.alb;
      return snapVal !== undefined && snapVal !== null ? String(snapVal) : undefined;
    })();

    const latestProgressRbs = progressNotes.find((n) => n.vitals?.rbs?.trim())?.vitals?.rbs?.trim();
    const resolvedRbs =
      latestLabVal('rbs') || latestProgressRbs || patient.initialVitals.rbs?.trim() || undefined;

    return {
      patientName: patient.name,
      age: patient.age !== null ? String(patient.age) : undefined,
      sex: patient.sex,
      cr: latestLabVal('cr'),
      urea: latestLabVal('urea'),
      rbs: resolvedRbs,
      ph: latestLabVal('ph'),
      pco2: latestLabVal('pco2'),
      hco3: latestLabVal('hco3'),
      na: latestLabVal('na'),
      ca: latestLabVal('ca'),
      alb: latestAlb,
      defaultTab: 'egfr'
    };
  }, [patient, labs, progressNotes]);

  const handleOpenCalculator = (tab: NonNullable<CalculatorPrefill['defaultTab']> = 'egfr') => {
    navigate('/calculators', {
      state: { prefill: { ...calculatorPrefill, defaultTab: tab } }
    });
  };

  const handleBackToList = () => {
    const navState = location.state as { from?: string } | null;
    if (navState?.from) {
      navigate(-1);
      return;
    }
    navigate(patient?.status === 'archived' ? '/archive' : '/', { replace: true });
  };

  const handleArchiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !profile || archiving) return;
    setArchiving(true);
    try {
      await archivePatient(patient.id, archiveOutcome, archiveNotes, profile.displayName);
      invalidateArchiveCache();
      setFetchedPatient({
        ...patient,
        status: 'archived',
        archiveOutcome,
        archiveNotes: archiveNotes.trim(),
        archivedBy: profile.displayName
      });
      setArchiveModalOpen(false);
      setArchiveNotes('');
    } finally {
      setArchiving(false);
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !profile || restoring) return;
    const resolvedWard = resolveWardSelection(restoreWardOption, restoreCustomWard);
    if (!resolvedWard) {
      setRestoreError('يرجى كتابة اسم القسم / المكان.');
      return;
    }
    setRestoreError(null);
    setRestoring(true);
    try {
      await restoreArchivedPatient(
        patient.id,
        resolvedWard,
        profile.displayName,
        restoreBedOrRoom
      );
      removeArchivedPatientLocally(patient.id);
      setFetchedPatient({
        ...patient,
        status: 'active',
        ward: resolvedWard,
        bedOrRoom: restoreBedOrRoom.trim()
      });
      setRestoreModalOpen(false);
    } catch {
      setRestoreError('تعذر استعادة المريض. حاول مرة أخرى.');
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
      removeArchivedPatientLocally(patient.id);
      navigate('/', { replace: true });
    } finally {
      setDeleting(false);
    }
  };

  const loadingPatient = !patient && (activePatientsLoading || fetchingPatient || !patientLookupDone);

  if (loadingPatient) {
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
          replace
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-700 text-white text-sm font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لقائمة المرضى
        </Link>
      </div>
    );
  }

  const activeDrugsCount = drugs.filter((d) => d.status === 'active').length;
  const totalCulturesCount = cultures.length + legacyCultureLabs.length;
  const pendingCulturesCount = cultures.filter((c) => c.status === 'pending').length;
  const hasInitialImaging = Boolean(
    patient.initialImagingType?.trim() || patient.initialImagingFindings?.trim()
  );
  const totalImagingCount =
    imagingStudies.length +
    (hasInitialImaging ? 1 : 0) +
    patient.ultrasoundNotes.length +
    patient.otherRadiologyNotes.length;
  const pendingImagingCount = imagingStudies.filter((s) => s.status === 'pending').length;

  // Exact 6 top-level clinical tabs in logical order (show count badge once loaded)
  const tabs: {
    id: PatientTab;
    label: string;
    count?: number;
    hasPending?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'progress',
      label: 'المتابعة اليومية',
      count: loadedTabs.progress ? progressNotes.length : undefined,
      icon: <Activity className="w-4 h-4" />
    },
    {
      id: 'labs',
      label: 'التحاليل',
      count: loadedTabs.labs ? labsTabCount : undefined,
      icon: <FlaskConical className="w-4 h-4" />
    },
    {
      id: 'drugs',
      label: 'الأدوية',
      count: loadedTabs.drugs ? activeDrugsCount : undefined,
      icon: <Pill className="w-4 h-4" />
    },
    {
      id: 'cultures',
      label: 'المزارع',
      count: loadedTabs.cultures ? totalCulturesCount : undefined,
      hasPending: pendingCulturesCount > 0,
      icon: <Microscope className="w-4 h-4" />
    },
    {
      id: 'imaging',
      label: 'الأشعات',
      count: loadedTabs.imaging ? totalImagingCount : undefined,
      hasPending: pendingImagingCount > 0,
      icon: <Scan className="w-4 h-4" />
    },
    {
      id: 'hd',
      label: 'الغسيل الدموي',
      count: loadedTabs.hd ? hdSessions.length : undefined,
      icon: <Droplets className="w-4 h-4" />
    }
  ];

  const admMeta = ADMISSION_TYPE_META[patient.admissionType];
  const origMeta = ORIGIN_META[patient.origin];
  const activeTabIsLoading = loadingTabs[activeTab] && !loadedTabs[activeTab];

  return (
    <>
      <div className="no-print space-y-4">
        {/* Patient Header Card */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-soft space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0"
                  aria-label="رجوع"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
                      {patient.name}
                    </h1>
                    <DclAlertBadge
                      complaintTags={patient.complaintTags}
                      complaintHpi={patient.complaintHpi}
                      size="sm"
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span>{patient.age !== null ? `${patient.age} سنة` : 'العمر غير مسجل'}</span>
                    <span>•</span>
                    <span>{patient.sex === 'female' ? 'أنثى' : 'ذكر'}</span>
                    <span>•</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {patient.ward}
                    </span>
                    {patient.bedOrRoom && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-950/60 border border-brand-200/80 dark:border-brand-800/80 text-[11px] font-bold text-brand-800 dark:text-brand-300">
                        {patient.bedOrRoom}
                      </span>
                    )}
                    <span>•</span>
                    <span>دخول: {formatDateArabic(patient.admissionDate)}</span>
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

              {patient.provisionalDiagnosis && (
                <div className="text-xs sm:text-sm font-bold text-brand-900 dark:text-brand-200 bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200/70 dark:border-brand-900/70 rounded-xl px-3 py-1.5">
                  <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-400 ml-1.5">
                    التشخيص:
                  </span>
                  {patient.provisionalDiagnosis}
                </div>
              )}
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                title="تعديل بيانات المريض والتقييم المبدئي"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-brand-50 dark:hover:bg-brand-950/50 text-xs font-bold transition"
              >
                <Pencil className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                تعديل البيانات
              </button>

              {patient.status === 'active' && (
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-bold transition"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  تحويل قسم
                </button>
              )}

              <button
                type="button"
                disabled={preparingPrint}
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 disabled:opacity-60 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                {preparingPrint ? 'جاري التجهيز...' : 'طباعة PDF'}
              </button>

              {patient.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => setArchiveModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-bold transition"
                >
                  <Archive className="w-3.5 h-3.5" />
                  نقل للأرشيف
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRestoreWardOption(patient.ward || availableWards[0] || 'الداخلي');
                    setRestoreCustomWard('');
                    setRestoreBedOrRoom(patient.bedOrRoom ?? '');
                    setRestoreError(null);
                    setRestoreModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-bold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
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

          {/* Collapsible Initial Assessment & Full Demographics Drawer */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAssessmentExpanded((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-brand-700 dark:hover:text-brand-300 transition py-1"
            >
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                التقييم المبدئي والتاريخ المرضي والفحص (Initial Assessment)
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${assessmentExpanded ? 'rotate-180' : ''}`}
              />
            </button>

            {assessmentExpanded && (
              <div className="mt-3 space-y-3 text-xs sm:text-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500">
                      الشكوى وتاريخ المرض (Complaint &amp; HPI)
                    </div>
                    <ComplaintTagsPills
                      tags={patient.complaintTags}
                      complaintHpi={patient.complaintHpi}
                    />
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {patient.complaintHpi ||
                        ((patient.complaintTags?.length ?? 0) === 0 ? '—' : '')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500">
                      التاريخ المرضي السابق (PMH)
                    </div>
                    <PmhTagsPills tags={patient.pmhTags} />
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {patient.pmh || ((patient.pmhTags?.length ?? 0) === 0 ? '—' : '')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 ltr-field">
                  {[
                    { label: 'BP', value: formatVitalDisplay('bp', patient.initialVitals.bp) },
                    { label: 'HR', value: formatVitalDisplay('hr', patient.initialVitals.hr) },
                    { label: 'SpO2', value: formatVitalDisplay('o2Sat', patient.initialVitals.o2Sat) },
                    { label: 'Temp', value: formatVitalDisplay('temp', patient.initialVitals.temp) },
                    { label: 'RR', value: formatVitalDisplay('rr', patient.initialVitals.rr) },
                    { label: 'RBS', value: formatVitalDisplay('rbs', patient.initialVitals.rbs) }
                  ].map((v) => (
                    <div
                      key={v.label}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-2"
                    >
                      <div className="text-[10px] font-semibold text-slate-500">{v.label}</div>
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 ltr-num">
                        {v.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-1">
                    <div className="text-[11px] font-bold text-slate-500">
                      الفحص العام (General Exam)
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {patient.generalExam || '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-1">
                    <div className="text-[11px] font-bold text-slate-500">
                      الفحص الموضعي (Local Exam)
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {patient.localExam || '—'}
                    </p>
                  </div>
                </div>

                {/* Initial Imaging / ER POCUS inside Initial Assessment */}
                {hasInitialImaging && (
                  <div className="rounded-xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/60 dark:bg-teal-950/30 p-3 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-teal-900 dark:text-teal-200">
                      <ScanLine className="w-3.5 h-3.5 shrink-0" />
                      <span>الأشعة الأولية / POCUS الاستقبال:</span>
                      <span dir="ltr" className="ltr-field">
                        {patient.initialImagingType || 'Initial Imaging'}
                      </span>
                      {patient.initialImagingContrast && (
                        <span
                          dir="ltr"
                          className="ltr-field px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold border border-teal-200 dark:border-teal-800"
                        >
                          {patient.initialImagingContrast}
                        </span>
                      )}
                    </div>
                    {patient.initialImagingFindings && (
                      <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {patient.initialImagingFindings}
                      </p>
                    )}
                  </div>
                )}

                {patient.followUpType && (
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold text-slate-500">نوع المتابعة: </span>
                    {patient.followUpType}
                  </div>
                )}

                <div className="text-[11px] text-slate-400 flex flex-wrap justify-between gap-2 pt-1">
                  <span>أُنشئ بواسطة: {patient.createdBy || '—'}</span>
                  <span>
                    آخر تحديث: {patient.updatedBy || '—'} • {formatTimestampCairo(patient.updatedAt)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Quick-Calculator Links */}
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-200/70 dark:border-slate-800">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">
              <Calculator className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              حساب سريع:
            </span>
            {(
              [
                { id: 'egfr', label: 'eGFR (CKD-EPI 2021)' },
                { id: 'abg', label: 'ABG Analyzer' },
                { id: 'bicarb', label: 'HCO3 Deficit' },
                { id: 'ktv', label: 'Kt/V & URR' },
                { id: 'osmolality', label: 'Serum Osmolality' },
                { id: 'corrected_na', label: 'Corrected Sodium' },
                { id: 'corrected_ca', label: 'Corrected Calcium' }
              ] as const
            ).map((calc) => (
              <button
                key={calc.id}
                type="button"
                onClick={() => handleOpenCalculator(calc.id)}
                dir="ltr"
                className="ltr-field inline-flex items-center px-2.5 py-1 rounded-lg bg-brand-50 dark:bg-brand-950/50 border border-brand-200/80 dark:border-brand-800/80 text-brand-800 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/60 text-xs font-bold transition"
              >
                {calc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chronological Transfer History Timeline */}
        <TransferHistoryTimeline transfers={patient.transferHistory} />

        {/* Animated 6-Tab Bar + Subtle Manual Refresh Icon */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          t.hasPending
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200'
                            : 'bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={refreshingActiveTab || loadingTabs[activeTab]}
            onClick={handleManualRefreshTab}
            title="تحديث بيانات التبويب الحالي"
            aria-label="تحديث بيانات التبويب الحالي"
            className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-soft transition shrink-0 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshingActiveTab || loadingTabs[activeTab] ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        {/* Active Tab Content */}
        <ErrorBoundary sectionName="ملف المريض">
          {activeTabIsLoading ? (
            <div className="space-y-3">
              <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
            >
              {activeTab === 'progress' && (
                <PatientProgressTab
                  patientId={patient.id}
                  notes={progressNotes}
                  onNotesChange={setProgressNotes}
                />
              )}
              {activeTab === 'labs' && (
                <PatientLabsTab
                  patient={patient}
                  labs={labs}
                  onLabsChange={setLabs}
                  onColumnOrderSaved={(nextOrder) => {
                    if (!activePatientMatch) {
                      setFetchedPatient((prev) =>
                        prev ? { ...prev, labColumnOrder: nextOrder } : prev
                      );
                    }
                  }}
                />
              )}
              {activeTab === 'drugs' && (
                <PatientDrugsTab
                  patientId={patient.id}
                  drugs={drugs}
                  onDrugsChange={setDrugs}
                />
              )}
              {activeTab === 'cultures' && (
                <PatientCulturesTab
                  patientId={patient.id}
                  cultures={cultures}
                  onCulturesChange={setCultures}
                  legacyCultureLabs={legacyCultureLabs}
                  onLegacyLabDelete={(labId) =>
                    setLabs((prev) => prev.filter((item) => item.id !== labId))
                  }
                />
              )}
              {activeTab === 'imaging' && (
                <PatientImagingTab
                  patient={patient}
                  imagingStudies={imagingStudies}
                  onImagingChange={setImagingStudies}
                  onEditInitialImaging={() => setEditModalOpen(true)}
                />
              )}
              {activeTab === 'hd' && (
                <PatientHdTab
                  patientId={patient.id}
                  hdSessions={hdSessions}
                  onSessionsChange={setHdSessions}
                />
              )}
            </motion.div>
          )}
        </ErrorBoundary>

        {/* Edit Patient Info Modal */}
        <EditPatientModal
          open={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          patient={patient}
          onSaved={() => {
            if (!activePatientMatch) {
              refreshPatientHeaderOnce();
              invalidateArchiveCache();
            }
          }}
        />

        {/* Transfer Ward Modal */}
        <TransferWardModal
          open={transferModalOpen}
          onClose={() => setTransferModalOpen(false)}
          patient={patient}
        />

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
            <WardSelector
              label="اختر القسم / العناية"
              options={restoreWardOptions}
              selectedOption={restoreWardOption}
              customWard={restoreCustomWard}
              onSelectedOptionChange={setRestoreWardOption}
              onCustomWardChange={setRestoreCustomWard}
              selectClassName="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
              inputClassName="w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تفاصيل الغرفة / السرير — اختياري
              </label>
              <input
                type="text"
                value={restoreBedOrRoom}
                onChange={(e) => setRestoreBedOrRoom(e.target.value)}
                placeholder="مثال: غرفة 3 — سرير 2 / سرير عناية 5"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold"
              />
            </div>
            {restoreError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {restoreError}
              </div>
            )}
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

      {/* Native Printable Clinical Sheet (visible only in @media print) */}
      <PrintablePatientSheet
        patient={patient}
        progressNotes={progressNotes}
        drugs={drugs}
        labs={labs}
        cultures={cultures}
        imagingStudies={imagingStudies}
        hdSessions={hdSessions}
      />
    </>
  );
};
