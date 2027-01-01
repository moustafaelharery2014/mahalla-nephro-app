import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  FilePlus,
  ScanLine,
  Siren,
  Trash2
} from 'lucide-react';
import {
  closeConsultOneTime,
  convertConsultToPatient,
  createConsult,
  hardDeleteConsultAdmin,
  updateConsultDetails
} from '../services/firestoreService';
import { AdmissionType, ConsultRecord, ConsultType, ImagingContrast, PatientSex } from '../types';
import {
  ADMISSION_TYPE_META,
  CONSULT_CLOSE_OUTCOMES,
  orderComplaintTagsWithDclFirst
} from '../utils/constants';
import { formatTimestampCairo, getPreviousShiftDate } from '../utils/cairoTime';
import { normalizeNumericInput, parseNumericValue } from '../utils/numeric';
import { useAuth } from '../contexts/AuthContext';
import { useAppData } from '../contexts/AppDataContext';
import { Modal } from '../components/Modal';
import { WardSelector } from '../components/WardSelector';
import { UnitInput } from '../components/UnitInput';
import { SmartBPInput } from '../components/SmartBPInput';
import {
  ComplaintChecklist,
  ComplaintTagsPills,
  DclAlertBadge,
  PmhChecklist,
  PmhTagsPills
} from '../components/ClinicalChecklists';
import { InitialImagingSection } from '../components/InitialImagingSection';
import { sanitizeVitalInput, VITAL_FIELD_META } from '../utils/vitals';
import { resolveWardSelection } from '../utils/wards';

export const ConsultsPage: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const {
    availableWards,
    currentShiftDate,
    inProgressConsults: inProgress,
    inProgressConsultsLoading: loading,
    todayShiftConsults
  } = useAppData();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ConsultType>('er');

  // Add / Edit consult modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingConsult, setEditingConsult] = useState<ConsultRecord | null>(null);
  const [consultType, setConsultType] = useState<ConsultType>('er');
  const [shiftChoice, setShiftChoice] = useState<'current' | 'previous'>('current');
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<PatientSex>('male');
  const [referringDepartment, setReferringDepartment] = useState('');
  const [complaintTags, setComplaintTags] = useState<string[]>([]);
  const [complaintHpi, setComplaintHpi] = useState('');
  const [pmhTags, setPmhTags] = useState<string[]>([]);
  const [pmh, setPmh] = useState('');
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState('');
  const [bp, setBp] = useState('');
  const [hr, setHr] = useState('');
  const [temp, setTemp] = useState('');
  const [rr, setRr] = useState('');
  const [o2Sat, setO2Sat] = useState('');
  const [rbs, setRbs] = useState('');
  const [initialCr, setInitialCr] = useState('');
  const [initialK, setInitialK] = useState('');
  const [initialNa, setInitialNa] = useState('');
  const [initialHb, setInitialHb] = useState('');
  const [initialPh, setInitialPh] = useState('');
  const [initialHco3, setInitialHco3] = useState('');
  const [initialPco2, setInitialPco2] = useState('');
  const [initialLabsText, setInitialLabsText] = useState('');
  const [initialImagingType, setInitialImagingType] = useState('');
  const [initialImagingContrast, setInitialImagingContrast] = useState<ImagingContrast | ''>('');
  const [initialImagingFindings, setInitialImagingFindings] = useState('');
  const [notes, setNotes] = useState('');
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Convert modal
  const [convertingConsult, setConvertingConsult] = useState<ConsultRecord | null>(null);
  const [targetWardOption, setTargetWardOption] = useState(availableWards[0] ?? 'الداخلي');
  const [targetCustomWard, setTargetCustomWard] = useState('');
  const [targetBedOrRoom, setTargetBedOrRoom] = useState('');
  const [targetAdmissionType, setTargetAdmissionType] = useState<AdmissionType>('primary');
  const [targetFollowUpType, setTargetFollowUpType] = useState('');
  const [convertError, setConvertError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  // Close (One-time) modal
  const [closingConsult, setClosingConsult] = useState<ConsultRecord | null>(null);
  const [closeOutcome, setCloseOutcome] = useState(CONSULT_CLOSE_OUTCOMES[0]);
  const [finalRec, setFinalRec] = useState('');
  const [closing, setClosing] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const erOpen = useMemo(
    () => inProgress.filter((c) => c.consultType === 'er'),
    [inProgress]
  );
  const otherOpen = useMemo(
    () => inProgress.filter((c) => c.consultType === 'other'),
    [inProgress]
  );
  const visibleConsults = activeTab === 'er' ? erOpen : otherOpen;

  const erTodayCount = useMemo(
    () => todayShiftConsults.filter((c) => c.consultType === 'er').length,
    [todayShiftConsults]
  );
  const otherTodayCount = useMemo(
    () => todayShiftConsults.filter((c) => c.consultType === 'other').length,
    [todayShiftConsults]
  );

  const previousShiftDate = getPreviousShiftDate(currentShiftDate);

  const openNewConsultModal = (type: ConsultType) => {
    setEditingConsult(null);
    setConsultType(type);
    setShiftChoice('current');
    setPatientName('');
    setAge('');
    setSex('male');
    setReferringDepartment(type === 'er' ? 'الاستقبال' : '');
    setComplaintTags([]);
    setComplaintHpi('');
    setPmhTags([]);
    setPmh('');
    setProvisionalDiagnosis('');
    setBp('');
    setHr('');
    setTemp('');
    setRr('');
    setO2Sat('');
    setRbs('');
    setInitialCr('');
    setInitialK('');
    setInitialNa('');
    setInitialHb('');
    setInitialPh('');
    setInitialHco3('');
    setInitialPco2('');
    setInitialLabsText('');
    setInitialImagingType('');
    setInitialImagingContrast('');
    setInitialImagingFindings('');
    setNotes('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditConsultModal = (c: ConsultRecord) => {
    setEditingConsult(c);
    setConsultType(c.consultType);
    setShiftChoice(c.shiftDate === currentShiftDate ? 'current' : 'previous');
    setPatientName(c.patientName);
    setAge(c.age !== null ? String(c.age) : '');
    setSex(c.sex);
    setReferringDepartment(c.referringDepartment);
    setComplaintTags(c.complaintTags ?? []);
    setComplaintHpi(c.complaintHpi);
    setPmhTags(c.pmhTags ?? []);
    setPmh(c.pmh);
    setProvisionalDiagnosis(c.provisionalDiagnosis);
    setBp(sanitizeVitalInput('bp', c.initialVitals.bp));
    setHr(sanitizeVitalInput('hr', c.initialVitals.hr));
    setTemp(sanitizeVitalInput('temp', c.initialVitals.temp));
    setRr(sanitizeVitalInput('rr', c.initialVitals.rr));
    setO2Sat(sanitizeVitalInput('o2Sat', c.initialVitals.o2Sat));
    setRbs(sanitizeVitalInput('rbs', c.initialVitals.rbs ?? ''));
    setInitialCr(c.initialCr ?? '');
    setInitialK(c.initialK ?? '');
    setInitialNa(c.initialNa ?? '');
    setInitialHb(c.initialHb ?? '');
    setInitialPh(c.initialPh ?? '');
    setInitialHco3(c.initialHco3 ?? '');
    setInitialPco2(c.initialPco2 ?? '');
    setInitialLabsText(c.initialLabsText);
    setInitialImagingType(c.initialImagingType ?? '');
    setInitialImagingContrast(c.initialImagingContrast ?? '');
    setInitialImagingFindings(c.initialImagingFindings ?? '');
    setNotes(c.notes);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingForm || !profile) return;
    if (!patientName.trim()) {
      setFormError('يرجى إدخال اسم المريض.');
      return;
    }

    const parsedAge = parseNumericValue(age);
    if (age.trim() && (parsedAge === null || parsedAge < 0 || parsedAge > 130)) {
      setFormError('يرجى إدخال عمر صحيح.');
      return;
    }

    setFormError(null);
    setSavingForm(true);
    try {
      const cleanedRbs = sanitizeVitalInput('rbs', rbs);
      const payload = {
        consultType,
        patientName: patientName.trim(),
        age: parsedAge,
        sex,
        referringDepartment:
          referringDepartment.trim() || (consultType === 'er' ? 'الاستقبال' : 'قسم آخر'),
        complaintHpi: complaintHpi.trim(),
        complaintTags: orderComplaintTagsWithDclFirst(complaintTags),
        pmh: pmh.trim(),
        pmhTags,
        provisionalDiagnosis: provisionalDiagnosis.trim(),
        initialVitals: {
          bp: sanitizeVitalInput('bp', bp),
          hr: sanitizeVitalInput('hr', hr),
          temp: sanitizeVitalInput('temp', temp),
          rr: sanitizeVitalInput('rr', rr),
          o2Sat: sanitizeVitalInput('o2Sat', o2Sat),
          ...(cleanedRbs ? { rbs: cleanedRbs } : {})
        },
        initialCr: initialCr.trim(),
        initialK: initialK.trim(),
        initialNa: initialNa.trim(),
        initialHb: initialHb.trim(),
        initialPh: initialPh.trim(),
        initialHco3: initialHco3.trim(),
        initialPco2: initialPco2.trim(),
        initialLabsText: initialLabsText.trim(),
        initialImagingType: initialImagingType.trim(),
        initialImagingContrast,
        initialImagingFindings: initialImagingFindings.trim(),
        notes: notes.trim()
      };

      if (editingConsult) {
        await updateConsultDetails(editingConsult.id, payload, profile.displayName);
      } else {
        const stampedShiftDate =
          shiftChoice === 'previous' ? previousShiftDate : currentShiftDate;
        await createConsult(
          {
            ...payload,
            shiftDate: stampedShiftDate
          },
          profile.displayName
        );
      }
      setFormOpen(false);
    } catch {
      setFormError('تعذر حفظ العرض. حاول مرة أخرى.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingConsult || converting || !profile) return;
    const resolvedWard = resolveWardSelection(targetWardOption, targetCustomWard);
    if (!resolvedWard) {
      setConvertError('يرجى كتابة اسم القسم / المكان.');
      return;
    }
    setConvertError(null);
    setConverting(true);
    try {
      const newPatientId = await convertConsultToPatient(
        convertingConsult,
        {
          ward: resolvedWard,
          bedOrRoom: targetBedOrRoom.trim(),
          admissionType: targetAdmissionType,
          followUpType: targetFollowUpType
        },
        profile.displayName
      );
      setConvertingConsult(null);
      navigate(`/patients/${newPatientId}`);
    } catch {
      setConvertError('تعذر تحويل العرض. حاول مرة أخرى.');
    } finally {
      setConverting(false);
    }
  };

  const handleConfirmClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingConsult || closing || !profile) return;
    setClosing(true);
    try {
      await closeConsultOneTime(
        closingConsult.id,
        closeOutcome,
        finalRec,
        profile.displayName
      );
      setClosingConsult(null);
      setFinalRec('');
    } finally {
      setClosing(false);
    }
  };

  const handleHardDelete = async (c: ConsultRecord) => {
    if (!isAdmin || deletingId) return;
    const confirmed = window.confirm(
      `حذف نهائي للعرض الخاص بالمريض "${c.patientName}"؟ لا يمكن التراجع عن هذا الإجراء.`
    );
    if (!confirmed) return;
    setDeletingId(c.id);
    try {
      await hardDeleteConsultAdmin(c.id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Shift Counters */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-brand-700 dark:text-brand-400" />
            العروض الجارية (جاري التقييم)
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
              <Clock className="w-3.5 h-3.5" />
              عروض الاستقبال اليوم (من 8 ص): <strong className="ltr-num">{erTodayCount}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              عروض الأقسام اليوم: <strong className="ltr-num">{otherTodayCount}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openNewConsultModal(activeTab)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold shadow-soft transition"
        >
          <FilePlus className="w-4 h-4" />
          تسجيل عرض جديد
        </button>
      </div>

      {/* Segmented Tabs: ER Consults vs Other Consults */}
      <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {(
          [
            {
              id: 'er',
              label: 'عروض الاستقبال (ER)',
              count: erOpen.length,
              icon: <Siren className="w-4 h-4" />
            },
            {
              id: 'other',
              label: 'عروض الأقسام الأخرى',
              count: otherOpen.length,
              icon: <ClipboardList className="w-4 h-4" />
            }
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold transition-colors ${
                active
                  ? 'text-brand-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="consult-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800 shadow-soft border border-slate-200/70 dark:border-slate-700"
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2">
                {tab.icon}
                <span>{tab.label}</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
                  {tab.count}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Consult Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : visibleConsults.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            لا توجد {activeTab === 'er' ? 'عروض استقبال' : 'عروض أقسام أخرى'} مفتوحة حالياً
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            يمكنك تسجيل أكثر من عرض في نفس الوقت ومتابعتها حتى التحويل للحجز أو إنهاء العرض.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleConsults.map((c) => {
            const isCarriedOver = c.shiftDate < currentShiftDate;
            return (
              <motion.div
                key={c.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-soft flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                          {c.patientName}
                        </h3>
                        <DclAlertBadge
                          complaintTags={c.complaintTags}
                          complaintHpi={c.complaintHpi}
                          size="sm"
                        />
                        {isCarriedOver && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700">
                            مُرحّل من الشفت السابق
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                        <span>{c.age !== null ? `${c.age} سنة` : 'العمر غير مسجل'}</span>
                        <span>•</span>
                        <span>{c.sex === 'female' ? 'أنثى' : 'ذكر'}</span>
                        <span>•</span>
                        <span>القسم المحوّل: {c.referringDepartment}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditConsultModal(c)}
                        title="تعديل بيانات العرض"
                        className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => handleHardDelete(c)}
                          title="حذف نهائي (أدمن)"
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {c.provisionalDiagnosis && (
                    <div className="text-xs sm:text-sm font-bold text-brand-800 dark:text-brand-300 bg-brand-50/70 dark:bg-brand-950/40 rounded-xl px-3 py-2 border border-brand-200/60 dark:border-brand-900">
                      {c.provisionalDiagnosis}
                    </div>
                  )}

                  {((c.complaintTags && c.complaintTags.length > 0) || c.complaintHpi) && (
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-slate-500">الشكوى (Complaint):</div>
                      <ComplaintTagsPills
                        tags={c.complaintTags}
                        complaintHpi={c.complaintHpi}
                      />
                      {c.complaintHpi && (
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {c.complaintHpi}
                        </p>
                      )}
                    </div>
                  )}

                  {((c.pmhTags && c.pmhTags.length > 0) || c.pmh) && (
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-slate-500">التاريخ المرضي (PMH):</div>
                      <PmhTagsPills tags={c.pmhTags} />
                      {c.pmh && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {c.pmh}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Initial Imaging / ER POCUS on Consult Card */}
                  {(c.initialImagingType || c.initialImagingFindings) && (
                    <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 p-2.5 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-teal-900 dark:text-teal-200">
                        <ScanLine className="w-3.5 h-3.5 shrink-0" />
                        <span dir="ltr" className="ltr-field">
                          {c.initialImagingType || 'Initial Imaging'}
                        </span>
                        {c.initialImagingContrast && (
                          <span
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold border border-teal-200 dark:border-teal-800"
                          >
                            {c.initialImagingContrast}
                          </span>
                        )}
                      </div>
                      {c.initialImagingFindings && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          {c.initialImagingFindings}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Quick Key Labs */}
                  {(c.initialCr ||
                    c.initialK ||
                    c.initialNa ||
                    c.initialHb ||
                    c.initialPh ||
                    c.initialHco3 ||
                    c.initialLabsText) && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5">
                      <div className="flex flex-wrap gap-1.5 ltr-field text-xs font-semibold">
                        {c.initialCr && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            Cr: {c.initialCr}
                          </span>
                        )}
                        {c.initialK && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            K: {c.initialK}
                          </span>
                        )}
                        {c.initialNa && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            Na: {c.initialNa}
                          </span>
                        )}
                        {c.initialHb && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            Hb: {c.initialHb}
                          </span>
                        )}
                        {c.initialPh && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            pH: {c.initialPh}
                          </span>
                        )}
                        {c.initialHco3 && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            HCO3: {c.initialHco3}
                          </span>
                        )}
                      </div>
                      {c.initialLabsText && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {c.initialLabsText}
                        </p>
                      )}
                    </div>
                  )}

                  {c.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-bold">ملاحظات: </span>
                      {c.notes}
                    </p>
                  )}

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                    <span>
                      شفت: <strong className="ltr-num">{c.shiftDate}</strong>
                    </span>
                    <span>
                      بواسطة {c.createdBy} • {formatTimestampCairo(c.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConvertingConsult(c);
                      setTargetWardOption(availableWards[0] ?? 'الداخلي');
                      setTargetCustomWard('');
                      setTargetBedOrRoom('');
                      setTargetAdmissionType('primary');
                      setTargetFollowUpType('');
                      setConvertError(null);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold transition"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    تحويل لحجز / متابعة
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClosingConsult(c);
                      setCloseOutcome(
                        c.consultType === 'er'
                          ? 'خروج من الاستقبال'
                          : 'حجز قسم آخر بدون متابعة'
                      );
                      setFinalRec('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-bold transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    إنهاء العرض (مرة واحدة)
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Consult Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingConsult ? 'تحديث بيانات العرض' : 'تسجيل عرض جديد'}
        subtitle="يدعم تسجيل عدة عروض متزامنة وربطها بشفت الـ 8 صباحاً"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveConsult} className="space-y-4">
          {!editingConsult && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  نوع العرض
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'er', label: 'عرض استقبال (ER)' },
                      { id: 'other', label: 'عرض قسم آخر' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setConsultType(opt.id);
                        if (opt.id === 'er' && !referringDepartment) {
                          setReferringDepartment('الاستقبال');
                        }
                      }}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                        consultType === opt.id
                          ? 'bg-brand-700 text-white border-brand-700'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الشفت التابع له العرض (توقيت القاهرة 8 ص)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShiftChoice('current')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                      shiftChoice === 'current'
                        ? 'bg-brand-700 text-white border-brand-700'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    الشفت الحالي ({currentShiftDate})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShiftChoice('previous')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                      shiftChoice === 'previous'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    الشفت السابق ({previousShiftDate})
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم المريض *
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  العمر
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={age}
                  onChange={(e) => setAge(normalizeNumericInput(e.target.value))}
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  النوع
                </label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as PatientSex)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-sm font-semibold"
                >
                  <option value="male">ذكر</option>
                  <option value="female">أنثى</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                القسم المحوّل / مكان التقييم
              </label>
              <input
                type="text"
                value={referringDepartment}
                onChange={(e) => setReferringDepartment(e.target.value)}
                placeholder="الاستقبال / الباطنة / العناية..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                التشخيص المبدئي
              </label>
              <input
                type="text"
                value={provisionalDiagnosis}
                onChange={(e) => setProvisionalDiagnosis(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                الشكوى وتاريخ المرض (Complaint &amp; HPI)
              </label>
              <ComplaintChecklist selected={complaintTags} onChange={setComplaintTags} />
              <textarea
                rows={2}
                value={complaintHpi}
                onChange={(e) => setComplaintHpi(e.target.value)}
                placeholder="تفاصيل إضافية عن الشكوى والمدة..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                التاريخ المرضي (PMH)
              </label>
              <PmhChecklist selected={pmhTags} onChange={setPmhTags} />
              <textarea
                rows={2}
                value={pmh}
                onChange={(e) => setPmh(e.target.value)}
                placeholder="تفاصيل إضافية عن التاريخ المرضي..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              العلامات الحيوية
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <SmartBPInput compact value={bp} onChange={setBp} />
              <UnitInput
                compact
                label={VITAL_FIELD_META.hr.label}
                unit={VITAL_FIELD_META.hr.unit}
                placeholder={VITAL_FIELD_META.hr.placeholder}
                inputMode={VITAL_FIELD_META.hr.inputMode}
                value={hr}
                onChange={(val) => setHr(sanitizeVitalInput('hr', val))}
              />
              <UnitInput
                compact
                label={VITAL_FIELD_META.o2Sat.label}
                unit={VITAL_FIELD_META.o2Sat.unit}
                placeholder={VITAL_FIELD_META.o2Sat.placeholder}
                inputMode={VITAL_FIELD_META.o2Sat.inputMode}
                value={o2Sat}
                onChange={(val) => setO2Sat(sanitizeVitalInput('o2Sat', val))}
              />
              <UnitInput
                compact
                label={VITAL_FIELD_META.temp.label}
                unit={VITAL_FIELD_META.temp.unit}
                placeholder={VITAL_FIELD_META.temp.placeholder}
                inputMode={VITAL_FIELD_META.temp.inputMode}
                value={temp}
                onChange={(val) => setTemp(sanitizeVitalInput('temp', val))}
              />
              <UnitInput
                compact
                label={VITAL_FIELD_META.rr.label}
                unit={VITAL_FIELD_META.rr.unit}
                placeholder={VITAL_FIELD_META.rr.placeholder}
                inputMode={VITAL_FIELD_META.rr.inputMode}
                value={rr}
                onChange={(val) => setRr(sanitizeVitalInput('rr', val))}
              />
              <UnitInput
                compact
                label={VITAL_FIELD_META.rbs.label}
                unit={VITAL_FIELD_META.rbs.unit}
                placeholder={VITAL_FIELD_META.rbs.placeholder}
                inputMode={VITAL_FIELD_META.rbs.inputMode}
                value={rbs}
                onChange={(val) => setRbs(sanitizeVitalInput('rbs', val))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              المعامل المبدئية (تُنقل تلقائياً لملف المريض عند التحويل)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-2.5">
              {[
                { label: 'Cr', unit: 'mg/dL', ph: '2.5', val: initialCr, set: setInitialCr },
                { label: 'K', unit: 'mEq/L', ph: '5.2', val: initialK, set: setInitialK },
                { label: 'Na', unit: 'mEq/L', ph: '136', val: initialNa, set: setInitialNa },
                { label: 'Hb', unit: 'g/dL', ph: '9.5', val: initialHb, set: setInitialHb },
                { label: 'pH', unit: '', ph: '7.30', val: initialPh, set: setInitialPh },
                { label: 'HCO3', unit: 'mEq/L', ph: '16', val: initialHco3, set: setInitialHco3 },
                { label: 'pCO2', unit: 'mmHg', ph: '32', val: initialPco2, set: setInitialPco2 }
              ].map((f) => (
                <UnitInput
                  key={f.label}
                  compact
                  label={f.label}
                  unit={f.unit || undefined}
                  placeholder={f.ph}
                  inputMode="decimal"
                  value={f.val}
                  onChange={(val) => f.set(normalizeNumericInput(val))}
                />
              ))}
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                معامل إضافية
              </label>
              <input
                type="text"
                value={initialLabsText}
                onChange={(e) => setInitialLabsText(e.target.value)}
                placeholder="معامل إضافية..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
            </div>
          </div>

          {/* Optional Initial Imaging / ER POCUS */}
          <InitialImagingSection
            imagingType={initialImagingType}
            imagingContrast={initialImagingContrast}
            imagingFindings={initialImagingFindings}
            onChangeType={setInitialImagingType}
            onChangeContrast={setInitialImagingContrast}
            onChangeFindings={setInitialImagingFindings}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملاحظات التقييم / الخطة المبدئية
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          {formError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
            >
              {savingForm ? 'جاري الحفظ...' : editingConsult ? 'حفظ التعديلات' : 'حفظ العرض'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Consult to Active Patient Modal */}
      <Modal
        open={!!convertingConsult}
        onClose={() => setConvertingConsult(null)}
        title="تحويل العرض إلى حجز / متابعة"
        subtitle={
          convertingConsult
            ? `سيتم إنشاء ملف مريض نشط لـ "${convertingConsult.patientName}" ونقل كافة البيانات والمعامل تلقائياً.`
            : undefined
        }
      >
        <form onSubmit={handleConfirmConvert} className="space-y-4">
          <WardSelector
            label="القسم / العناية المستهدف (Ward / ICU)"
            options={availableWards}
            selectedOption={targetWardOption}
            customWard={targetCustomWard}
            onSelectedOptionChange={setTargetWardOption}
            onCustomWardChange={setTargetCustomWard}
            selectClassName="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
            inputClassName="w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تفاصيل الغرفة / السرير — اختياري
            </label>
            <input
              type="text"
              value={targetBedOrRoom}
              onChange={(e) => setTargetBedOrRoom(e.target.value)}
              placeholder="مثال: غرفة 3 — سرير 2 / سرير عناية 5"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              نوع الحجز / المتابعة
            </label>
            <div className="space-y-2">
              {(Object.keys(ADMISSION_TYPE_META) as AdmissionType[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTargetAdmissionType(key)}
                  className={`w-full text-right px-4 py-3 rounded-xl border text-sm font-bold transition ${
                    targetAdmissionType === key
                      ? 'bg-brand-50 dark:bg-brand-950/50 border-brand-600 text-brand-900 dark:text-brand-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {ADMISSION_TYPE_META[key].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نوع المتابعة (اختياري)
            </label>
            <input
              type="text"
              value={targetFollowUpType}
              onChange={(e) => setTargetFollowUpType(e.target.value)}
              placeholder="مثال: متابعة AKI / جلسات غسيل..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          {convertError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {convertError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConvertingConsult(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={converting}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
            >
              {converting ? 'جاري التحويل...' : 'تأكيد التحويل وفتح الملف'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Close One-Time Consult Modal */}
      <Modal
        open={!!closingConsult}
        onClose={() => setClosingConsult(null)}
        title="إنهاء العرض (مرة واحدة)"
        subtitle={
          closingConsult
            ? `سيظل عرض "${closingConsult.patientName}" محسوباً ضمن إحصائيات شفت ${closingConsult.shiftDate} والإحصائيات الشهرية.`
            : undefined
        }
      >
        <form onSubmit={handleConfirmClose} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              النتيجة / القرار النهائي
            </label>
            <div className="space-y-2">
              {CONSULT_CLOSE_OUTCOMES.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setCloseOutcome(opt)}
                  className={`w-full text-right px-4 py-2.5 rounded-xl border text-sm font-bold transition ${
                    closeOutcome === opt
                      ? 'bg-brand-50 dark:bg-brand-950/50 border-brand-600 text-brand-900 dark:text-brand-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              التوصية النهائية (اختياري)
            </label>
            <textarea
              rows={3}
              value={finalRec}
              onChange={(e) => setFinalRec(e.target.value)}
              placeholder="مثال: خروج على علاج دوائي ومتابعة بالعيادة الخارجية..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClosingConsult(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={closing}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-60 text-sm font-bold"
            >
              {closing ? 'جاري الإنهاء...' : 'تأكيد إنهاء العرض'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
