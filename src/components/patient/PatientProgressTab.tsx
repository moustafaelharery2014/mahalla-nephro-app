import React, { useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Check, Clock, Pencil, PenLine, Plus, Trash2 } from 'lucide-react';
import {
  ProgressNote,
  ProgressVitals,
  QuickProgressFlag,
  UrineOutputStatus,
  VascularAccessType,
  VolumeStatus
} from '../../types';
import {
  QUICK_PROGRESS_FLAGS,
  URINE_OUTPUT_OPTIONS,
  VASCULAR_ACCESS_OPTIONS,
  VOLUME_STATUS_OPTIONS
} from '../../utils/constants';
import {
  formatTimestampCairo,
  getCairoDateTimeLocal,
  getShiftDateFromCairoLocalInput
} from '../../utils/cairoTime';
import {
  formatVitalWithUnit,
  sanitizeVitalInput,
  VITAL_FIELD_META
} from '../../utils/vitals';
import {
  addProgressNote,
  deleteSubcollectionDoc,
  updateProgressNote
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';
import { UnitInput } from '../UnitInput';

interface Props {
  patientId: string;
  notes: ProgressNote[];
  onNotesChange: React.Dispatch<React.SetStateAction<ProgressNote[]>>;
}

export const PatientProgressTab: React.FC<Props> = ({ patientId, notes, onNotesChange }) => {
  const { profile } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ProgressNote | null>(null);

  const [dateTime, setDateTime] = useState(() => getCairoDateTimeLocal());
  const [volumeStatus, setVolumeStatus] = useState<VolumeStatus | undefined>('Euvolemic');
  const [urineOutput, setUrineOutput] = useState<UrineOutputStatus | undefined>('Adequate');
  const [vascularAccess, setVascularAccess] = useState<VascularAccessType | undefined>('None');
  const [quickFlags, setQuickFlags] = useState<QuickProgressFlag[]>([]);

  // Structured vitals & In/Out
  const [bp, setBp] = useState('');
  const [hr, setHr] = useState('');
  const [o2Sat, setO2Sat] = useState('');
  const [temp, setTemp] = useState('');
  const [rr, setRr] = useState('');
  const [rbs, setRbs] = useState('');
  const [uopMl, setUopMl] = useState('');
  const [intakeMl, setIntakeMl] = useState('');

  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingNote(null);
    setDateTime(getCairoDateTimeLocal());
    setVolumeStatus('Euvolemic');
    setUrineOutput('Adequate');
    setVascularAccess('None');
    setQuickFlags([]);
    setBp('');
    setHr('');
    setO2Sat('');
    setTemp('');
    setRr('');
    setRbs('');
    setUopMl('');
    setIntakeMl('');
    setAssessment('');
    setPlan('');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (note: ProgressNote) => {
    setEditingNote(note);
    setDateTime(note.dateTime || getCairoDateTimeLocal());
    setVolumeStatus(note.volumeStatus);
    setUrineOutput(note.urineOutput);
    setVascularAccess(note.vascularAccess);
    setQuickFlags(note.quickFlags ?? []);
    setBp(sanitizeVitalInput('bp', note.vitals?.bp ?? ''));
    setHr(sanitizeVitalInput('hr', note.vitals?.hr ?? ''));
    setO2Sat(sanitizeVitalInput('o2Sat', note.vitals?.o2Sat ?? ''));
    setTemp(sanitizeVitalInput('temp', note.vitals?.temp ?? ''));
    setRr(sanitizeVitalInput('rr', note.vitals?.rr ?? ''));
    setRbs(sanitizeVitalInput('rbs', note.vitals?.rbs ?? ''));
    setUopMl(sanitizeVitalInput('uopMl', note.vitals?.uopMl ?? ''));
    setIntakeMl(sanitizeVitalInput('intakeMl', note.vitals?.intakeMl ?? ''));
    setAssessment(note.assessment ?? '');
    setPlan(note.plan ?? '');
    setError(null);
    setModalOpen(true);
  };

  const toggleFlag = (flag: QuickProgressFlag) => {
    setQuickFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;

    const cleanedVitals: ProgressVitals = {};
    const assignVital = (key: keyof ProgressVitals, raw: string) => {
      const cleaned = sanitizeVitalInput(key, raw);
      if (cleaned) cleanedVitals[key] = cleaned;
    };
    assignVital('bp', bp);
    assignVital('hr', hr);
    assignVital('o2Sat', o2Sat);
    assignVital('temp', temp);
    assignVital('rr', rr);
    assignVital('rbs', rbs);
    assignVital('uopMl', uopMl);
    assignVital('intakeMl', intakeMl);

    const hasVitals = Object.keys(cleanedVitals).length > 0;
    if (!assessment.trim() && !plan.trim() && quickFlags.length === 0 && !hasVitals) {
      setError('يرجى إدخال علامات حيوية أو تقييم أو خطة أو اختيار علامات سريعة قبل الحفظ.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const shiftDate = getShiftDateFromCairoLocalInput(dateTime);
      const payload = {
        dateTime,
        shiftDate,
        volumeStatus,
        urineOutput,
        vascularAccess,
        quickFlags,
        vitals: cleanedVitals,
        assessment: assessment.trim(),
        plan: plan.trim()
      };

      const nowTs = Timestamp.now();
      if (editingNote) {
        await updateProgressNote(patientId, editingNote.id, payload, profile.displayName);
        onNotesChange((prev) =>
          prev
            .map((item) =>
              item.id === editingNote.id
                ? {
                    ...item,
                    ...payload,
                    updatedBy: profile.displayName,
                    updatedByName: profile.displayName,
                    updatedAt: nowTs
                  }
                : item
            )
            .sort((a, b) => (b.dateTime || '').localeCompare(a.dateTime || ''))
        );
      } else {
        const newId = await addProgressNote(patientId, payload, profile.displayName);
        const created: ProgressNote = {
          id: newId,
          ...payload,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onNotesChange((prev) =>
          [created, ...prev].sort((a, b) => (b.dateTime || '').localeCompare(a.dateTime || ''))
        );
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ ملاحظة المتابعة. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف ملاحظة المتابعة اليومية هذه؟ لا يمكن التراجع.')) return;
    setDeletingId(noteId);
    try {
      await deleteSubcollectionDoc(patientId, 'progressNotes', noteId);
      onNotesChange((prev) => prev.filter((item) => item.id !== noteId));
    } finally {
      setDeletingId(null);
    }
  };

  const renderVitalBadges = (v?: ProgressVitals) => {
    if (!v) return null;
    const entries = [
      { label: 'BP', val: formatVitalWithUnit('bp', v.bp) },
      { label: 'HR', val: formatVitalWithUnit('hr', v.hr) },
      { label: 'SpO2', val: formatVitalWithUnit('o2Sat', v.o2Sat) },
      { label: 'Temp', val: formatVitalWithUnit('temp', v.temp) },
      { label: 'RR', val: formatVitalWithUnit('rr', v.rr) },
      { label: 'RBS', val: formatVitalWithUnit('rbs', v.rbs) },
      { label: 'UOP/24h', val: formatVitalWithUnit('uopMl', v.uopMl) },
      { label: 'Intake', val: formatVitalWithUnit('intakeMl', v.intakeMl) }
    ].filter((e) => Boolean(e.val));

    if (entries.length === 0) return null;

    return (
      <div className="flex flex-wrap gap-1.5 ltr-field">
        {entries.map((item) => (
          <span
            key={item.label}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs"
          >
            <span className="font-bold text-slate-500 dark:text-slate-400">{item.label}:</span>
            <span className="ltr-num font-extrabold text-slate-900 dark:text-white">{item.val}</span>
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Bar + Add Button */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PenLine className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            سجل المتابعة اليومية (Daily Progress)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            يمكنك تعديل أو تحديث ملاحظات نفس اليوم بدلاً من تكرارها.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold shadow-soft transition"
        >
          <Plus className="w-4 h-4" />
          تسجيل متابعة يومية
        </button>
      </div>

      {/* Progress Notes Timeline */}
      <div className="space-y-3">
        {notes.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            لم تُسجل أي متابعات يومية لهذا المريض بعد.
          </div>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800 pb-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Clock className="w-4 h-4 text-brand-700 dark:text-brand-400" />
                  <span className="ltr-num">{n.dateTime.replace('T', ' ')}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    شفت {n.shiftDate}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-brand-700 dark:text-brand-400">
                    {n.updatedBy}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(n)}
                    title="تعديل المتابعة"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === n.id}
                    onClick={() => handleDelete(n.id)}
                    title="حذف المتابعة"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Structured Vitals Badges */}
              {renderVitalBadges(n.vitals)}

              {/* Recorded Chips */}
              <div className="flex flex-wrap gap-1.5 ltr-field">
                {n.volumeStatus && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800">
                    Volume: {n.volumeStatus}
                  </span>
                )}
                {n.urineOutput && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800">
                    UOP: {n.urineOutput}
                  </span>
                )}
                {n.vascularAccess && n.vascularAccess !== 'None' && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                    Access: {n.vascularAccess}
                  </span>
                )}
                {n.quickFlags.map((flag) => (
                  <span
                    key={flag}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      flag === 'Need HD today'
                        ? 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                    }`}
                  >
                    {flag}
                  </span>
                ))}
              </div>

              {(n.assessment || n.plan) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  {n.assessment && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[11px] font-bold text-slate-500 mb-1">
                        التقييم الإكلينيكي
                      </div>
                      <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed">
                        {n.assessment}
                      </p>
                    </div>
                  )}
                  {n.plan && (
                    <div className="rounded-xl bg-brand-50/50 dark:bg-brand-950/30 p-3 border border-brand-200/60 dark:border-brand-900/60">
                      <div className="text-[11px] font-bold text-brand-700 dark:text-brand-400 mb-1">
                        الخطة والتعديلات
                      </div>
                      <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed">
                        {n.plan}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Subtle Edit Audit Line */}
              {n.updatedByName && n.updatedAt && (
                <div className="text-[11px] text-slate-400 dark:text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  آخر تعديل: {n.updatedByName} — {formatTimestampCairo(n.updatedAt)}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Daily Progress Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? 'تعديل المتابعة اليومية' : 'تسجيل متابعة يومية جديدة'}
        subtitle="العلامات الحيوية، توازن السوائل، والتقييم الإكلينيكي"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              التاريخ والوقت (Date &amp; Time)
            </label>
            <input
              type="datetime-local"
              dir="ltr"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="ltr-field w-full sm:w-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold"
            />
          </div>

          {/* Structured Vitals & In/Out Inputs with Persistent Labels & Fixed Unit Badges */}
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-3">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              العلامات الحيوية والداخل / الخارج (Vitals &amp; In/Out)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <UnitInput
                compact
                label={VITAL_FIELD_META.bp.label}
                unit={VITAL_FIELD_META.bp.unit}
                placeholder={VITAL_FIELD_META.bp.placeholder}
                inputMode={VITAL_FIELD_META.bp.inputMode}
                value={bp}
                onChange={(val) => setBp(sanitizeVitalInput('bp', val))}
              />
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
              <UnitInput
                compact
                label={VITAL_FIELD_META.uopMl.label}
                unit={VITAL_FIELD_META.uopMl.unit}
                placeholder={VITAL_FIELD_META.uopMl.placeholder}
                inputMode={VITAL_FIELD_META.uopMl.inputMode}
                value={uopMl}
                onChange={(val) => setUopMl(sanitizeVitalInput('uopMl', val))}
              />
              <UnitInput
                compact
                label={VITAL_FIELD_META.intakeMl.label}
                unit={VITAL_FIELD_META.intakeMl.unit}
                placeholder={VITAL_FIELD_META.intakeMl.placeholder}
                inputMode={VITAL_FIELD_META.intakeMl.inputMode}
                value={intakeMl}
                onChange={(val) => setIntakeMl(sanitizeVitalInput('intakeMl', val))}
              />
            </div>
          </div>

          {/* Fast Interactive Checklist Chips */}
          <div className="space-y-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Volume Status (حالة السوائل)
              </div>
              <div className="flex flex-wrap gap-1.5 ltr-field">
                {VOLUME_STATUS_OPTIONS.map((opt) => {
                  const active = volumeStatus === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setVolumeStatus(active ? undefined : opt)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? 'bg-brand-700 text-white border-brand-700 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-400'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Urine Output (إدرار البول)
              </div>
              <div className="flex flex-wrap gap-1.5 ltr-field">
                {URINE_OUTPUT_OPTIONS.map((opt) => {
                  const active = urineOutput === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setUrineOutput(active ? undefined : opt)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? 'bg-cyanaccent-600 text-white border-cyanaccent-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyanaccent-500'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Vascular Access (وصلة الغسيل)
              </div>
              <div className="flex flex-wrap gap-1.5 ltr-field">
                {VASCULAR_ACCESS_OPTIONS.map((opt) => {
                  const active = vascularAccess === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setVascularAccess(active ? undefined : opt)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-transparent shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Quick Flags (اختيار متعدد سريع)
              </div>
              <div className="flex flex-wrap gap-1.5 ltr-field">
                {QUICK_PROGRESS_FLAGS.map((flag) => {
                  const active = quickFlags.includes(flag);
                  return (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => toggleFlag(flag)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? flag === 'Need HD today'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      {flag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                التقييم الإكلينيكي (Clinical Assessment)
              </label>
              <textarea
                rows={3}
                value={assessment}
                onChange={(e) => setAssessment(e.target.value)}
                placeholder="Chest, edema, consciousness, clinical findings..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الخطة والتعديلات العلاجية (Plan &amp; Modifications)
              </label>
              <textarea
                rows={3}
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="Continue fluids / HD session / Follow-up K+ & ABG..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
            >
              {submitting
                ? 'جاري الحفظ...'
                : editingNote
                ? 'حفظ التعديلات'
                : 'إضافة المتابعة اليومية'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
