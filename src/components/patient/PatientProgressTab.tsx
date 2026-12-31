import React, { useState } from 'react';
import { Check, Clock, PenLine, Trash2 } from 'lucide-react';
import {
  ProgressNote,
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
import { addProgressNote, deleteSubcollectionDocAdmin } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  patientId: string;
  notes: ProgressNote[];
}

export const PatientProgressTab: React.FC<Props> = ({ patientId, notes }) => {
  const { profile, isAdmin } = useAuth();

  const [dateTime, setDateTime] = useState(() => getCairoDateTimeLocal());
  const [volumeStatus, setVolumeStatus] = useState<VolumeStatus | undefined>('Euvolemic');
  const [urineOutput, setUrineOutput] = useState<UrineOutputStatus | undefined>('Adequate');
  const [vascularAccess, setVascularAccess] = useState<VascularAccessType | undefined>('None');
  const [quickFlags, setQuickFlags] = useState<QuickProgressFlag[]>([]);
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleFlag = (flag: QuickProgressFlag) => {
    setQuickFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!assessment.trim() && !plan.trim() && quickFlags.length === 0) {
      setError('يرجى إدخال التقييم أو الخطة أو اختيار علامات سريعة قبل الحفظ.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const shiftDate = getShiftDateFromCairoLocalInput(dateTime);
      await addProgressNote(
        patientId,
        {
          dateTime,
          shiftDate,
          volumeStatus,
          urineOutput,
          vascularAccess,
          quickFlags,
          assessment: assessment.trim(),
          plan: plan.trim()
        },
        profile.displayName
      );
      setDateTime(getCairoDateTimeLocal());
      setAssessment('');
      setPlan('');
      setQuickFlags([]);
    } catch {
      setError('تعذر حفظ ملاحظة المتابعة. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!isAdmin) return;
    if (!window.confirm('حذف ملاحظة المتابعة هذه نهائياً؟')) return;
    await deleteSubcollectionDocAdmin(patientId, 'progressNotes', noteId);
  };

  return (
    <div className="space-y-5">
      {/* Add Daily Progress Note Form with Fast Interactive Checklist Chips */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PenLine className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            تسجيل متابعة يومية جديدة
          </h2>
          <input
            type="datetime-local"
            dir="ltr"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="ltr-field rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
          />
        </div>

        {/* Fast Interactive Checklist Chips */}
        <div className="space-y-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3.5">
          {/* Volume Status */}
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

          {/* Urine Output */}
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

          {/* Vascular Access */}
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

          {/* Quick Flags */}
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
              العلامات الحيوية والداخل/الخارج والتقييم الإكلينيكي (Vitals & In/Out & Assessment)
            </label>
            <textarea
              rows={3}
              value={assessment}
              onChange={(e) => setAssessment(e.target.value)}
              placeholder="BP, HR, UOP / 24h, chest, edema, clinical findings..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الخطة والتعديلات العلاجية (Plan & Modifications)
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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
          >
            {submitting ? 'جاري الحفظ...' : 'إضافة المتابعة اليومية'}
          </button>
        </div>
      </form>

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
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-brand-700 dark:text-brand-400">
                    {n.updatedBy}
                  </span>
                  {n.updatedAt && <span>• {formatTimestampCairo(n.updatedAt)}</span>}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {n.assessment && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
                    <div className="text-[11px] font-bold text-slate-500 mb-1">
                      التقييم والعلامات الحيوية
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
            </div>
          ))
        )}
      </div>
    </div>
  );
};
