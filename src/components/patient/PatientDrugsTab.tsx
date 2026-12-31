import React, { useState } from 'react';
import { Pill, RotateCcw, StopCircle, Trash2 } from 'lucide-react';
import { DrugRecord } from '../../types';
import { DRUG_FREQUENCIES, DRUG_ROUTES } from '../../utils/constants';
import { getCairoDateString } from '../../utils/cairoTime';
import {
  addDrug,
  deleteSubcollectionDocAdmin,
  resumeDrug,
  stopDrug
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  patientId: string;
  drugs: DrugRecord[];
}

export const PatientDrugsTab: React.FC<Props> = ({ patientId, drugs }) => {
  const { profile, isAdmin } = useAuth();

  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [route, setRoute] = useState('IV');
  const [frequency, setFrequency] = useState('OD');
  const [startedAt, setStartedAt] = useState(() => getCairoDateString());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyDrugId, setBusyDrugId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeDrugs = drugs.filter((d) => d.status === 'active');
  const stoppedDrugs = drugs.filter((d) => d.status === 'stopped');

  const handleAddDrug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!name.trim()) {
      setError('يرجى إدخال اسم الدواء.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await addDrug(
        patientId,
        {
          name: name.trim(),
          dose: dose.trim(),
          route,
          frequency,
          startedAt: startedAt || getCairoDateString(),
          notes: notes.trim()
        },
        profile.displayName
      );
      setName('');
      setDose('');
      setNotes('');
    } catch {
      setError('تعذر إضافة الدواء.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStop = async (drugId: string) => {
    if (!profile || busyDrugId) return;
    setBusyDrugId(drugId);
    try {
      await stopDrug(patientId, drugId, profile.displayName);
    } finally {
      setBusyDrugId(null);
    }
  };

  const handleResume = async (drugId: string) => {
    if (!profile || busyDrugId) return;
    setBusyDrugId(drugId);
    try {
      await resumeDrug(patientId, drugId, profile.displayName);
    } finally {
      setBusyDrugId(null);
    }
  };

  const handleHardDelete = async (drugId: string) => {
    if (!isAdmin) return;
    if (!window.confirm('حذف الدواء نهائياً من السجل؟')) return;
    await deleteSubcollectionDocAdmin(patientId, 'drugs', drugId);
  };

  return (
    <div className="space-y-5">
      {/* Add New Drug Form */}
      <form
        onSubmit={handleAddDrug}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-3.5"
      >
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Pill className="w-4 h-4 text-brand-700 dark:text-brand-400" />
          إضافة دواء جديد لشيت العلاج
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              اسم الدواء (Drug Name) *
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Meropenem / Lasix / Calcium Gluconate"
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الجرعة (Dose)
            </label>
            <input
              type="text"
              dir="ltr"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              placeholder="e.g. 500 mg"
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الطريقة (Route)
            </label>
            <select
              dir="ltr"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {DRUG_ROUTES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              التكرار (Freq)
            </label>
            <select
              dir="ltr"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {DRUG_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              تاريخ البدء
            </label>
            <input
              type="date"
              dir="ltr"
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              ملاحظات (تعديل الجرعة الكلوية / التوقيت مع الغسيل)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: Renal adjusted — بعد جلسة الغسيل"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
          >
            {submitting ? 'جاري الإضافة...' : 'إضافة للشيت النشط'}
          </button>
        </div>
      </form>

      {/* Active Drugs */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white">
            الأدوية الجارية حالياً (Active Drugs)
          </h3>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {activeDrugs.length}
          </span>
        </div>

        {activeDrugs.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد أدوية نشطة مسجلة حالياً.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {activeDrugs.map((d) => (
              <div
                key={d.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 ltr-field">
                    <span className="text-base font-extrabold text-slate-900 dark:text-white">
                      {d.name}
                    </span>
                    {d.dose && (
                      <span className="px-2 py-0.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300 text-xs font-bold border border-brand-200 dark:border-brand-800">
                        {d.dose}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold">
                      {d.route} • {d.frequency}
                    </span>
                  </div>
                  {d.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{d.notes}</p>
                  )}
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    بدأ: <span className="ltr-num font-semibold">{d.startedAt}</span> • بواسطة{' '}
                    {d.updatedBy}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyDrugId === d.id}
                    onClick={() => handleStop(d.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition disabled:opacity-50"
                  >
                    <StopCircle className="w-4 h-4" />
                    إيقاف الدواء
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleHardDelete(d.id)}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stopped Drugs History */}
      {stoppedDrugs.length > 0 && (
        <section className="rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-600 dark:text-slate-300">
              الأدوية الموقوفة (Stopped Drugs History)
            </h3>
            <span className="text-xs font-bold text-slate-500">{stoppedDrugs.length}</span>
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {stoppedDrugs.map((d) => (
              <div
                key={d.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 opacity-80"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 ltr-field">
                    <span className="text-sm font-bold line-through text-slate-600 dark:text-slate-400">
                      {d.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {d.dose} {d.route} {d.frequency}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    بدأ: <span className="ltr-num">{d.startedAt}</span> • أُوقف:{' '}
                    <span className="ltr-num font-semibold">{d.stoppedAt || '—'}</span>
                    {d.stoppedBy ? ` (${d.stoppedBy})` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyDrugId === d.id}
                    onClick={() => handleResume(d.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 text-xs font-bold transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    إعادة تفعيل
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleHardDelete(d.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
