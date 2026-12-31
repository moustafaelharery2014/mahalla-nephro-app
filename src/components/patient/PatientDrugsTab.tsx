import React, { useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Pencil, Pill, RotateCcw, StopCircle, Trash2 } from 'lucide-react';
import { DrugRecord } from '../../types';
import { DRUG_FREQUENCIES, DRUG_ROUTES } from '../../utils/constants';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import {
  addDrug,
  adjustDrugDoseBatch,
  deleteSubcollectionDoc,
  resumeDrug,
  stopDrug,
  updateDrugTypoFix
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';

interface Props {
  patientId: string;
  drugs: DrugRecord[];
  onDrugsChange: React.Dispatch<React.SetStateAction<DrugRecord[]>>;
}

type DrugEditMode = 'typo' | 'adjust';

export const PatientDrugsTab: React.FC<Props> = ({ patientId, drugs, onDrugsChange }) => {
  const { profile } = useAuth();

  // Add new drug form state
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [route, setRoute] = useState('IV');
  const [frequency, setFrequency] = useState('OD');
  const [startedAt, setStartedAt] = useState(() => getCairoDateString());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyDrugId, setBusyDrugId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Smart Edit Medication Modal state
  const [editingDrug, setEditingDrug] = useState<DrugRecord | null>(null);
  const [editMode, setEditMode] = useState<DrugEditMode>('typo');
  const [editName, setEditName] = useState('');
  const [editDose, setEditDose] = useState('');
  const [editRoute, setEditRoute] = useState('IV');
  const [editFrequency, setEditFrequency] = useState('OD');
  const [editStartedAt, setEditStartedAt] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const activeDrugs = drugs.filter((d) => d.status === 'active');
  const historyDrugs = drugs.filter((d) => d.status === 'adjusted' || d.status === 'stopped');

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
      const payload = {
        name: name.trim(),
        dose: dose.trim(),
        route,
        frequency,
        startedAt: startedAt || getCairoDateString(),
        notes: notes.trim()
      };
      const newId = await addDrug(patientId, payload, profile.displayName);
      const nowTs = Timestamp.now();
      const created: DrugRecord = {
        id: newId,
        ...payload,
        status: 'active',
        stoppedAt: null,
        stoppedBy: null,
        updatedBy: profile.displayName,
        createdAt: nowTs,
        updatedAt: nowTs
      };
      onDrugsChange((prev) => [created, ...prev]);
      setName('');
      setDose('');
      setNotes('');
    } catch {
      setError('تعذر إضافة الدواء.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditDrugModal = (drug: DrugRecord) => {
    const todayCairo = getCairoDateString();
    const isSameDay = drug.startedAt === todayCairo;
    setEditingDrug(drug);
    setEditMode(isSameDay ? 'typo' : 'adjust');
    setEditName(drug.name);
    setEditDose(drug.dose);
    setEditRoute(drug.route || 'IV');
    setEditFrequency(drug.frequency || 'OD');
    setEditStartedAt(drug.startedAt || todayCairo);
    setEditNotes(drug.notes ?? '');
    setEditError(null);
  };

  const handleSaveEditDrug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDrug || savingEdit || !profile) return;
    if (!editName.trim()) {
      setEditError('يرجى إدخال اسم الدواء.');
      return;
    }

    setEditError(null);
    setSavingEdit(true);
    try {
      const payload = {
        name: editName.trim(),
        dose: editDose.trim(),
        route: editRoute,
        frequency: editFrequency,
        startedAt: editStartedAt || getCairoDateString(),
        notes: editNotes.trim()
      };
      const nowTs = Timestamp.now();

      if (editMode === 'typo') {
        await updateDrugTypoFix(patientId, editingDrug.id, payload, profile.displayName);
        onDrugsChange((prev) =>
          prev.map((d) =>
            d.id === editingDrug.id
              ? {
                  ...d,
                  ...payload,
                  updatedBy: profile.displayName,
                  updatedByName: profile.displayName,
                  updatedAt: nowTs
                }
              : d
          )
        );
      } else {
        const res = await adjustDrugDoseBatch(patientId, editingDrug, payload, profile.displayName);
        const newActive: DrugRecord = {
          id: res.newId,
          ...payload,
          startedAt: res.todayCairo,
          status: 'active',
          stoppedAt: null,
          stoppedBy: null,
          adjustedAt: null,
          adjustedBy: null,
          adjustmentNote: null,
          previousMedicationId: editingDrug.id,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onDrugsChange((prev) => [
          newActive,
          ...prev.map((d) =>
            d.id === editingDrug.id
              ? {
                  ...d,
                  status: 'adjusted' as const,
                  stoppedAt: res.todayCairo,
                  stoppedBy: profile.displayName,
                  adjustedAt: res.todayCairo,
                  adjustedBy: profile.displayName,
                  adjustmentNote: res.adjustmentNote,
                  updatedBy: profile.displayName,
                  updatedByName: profile.displayName,
                  updatedAt: nowTs
                }
              : d
          )
        ]);
      }
      setEditingDrug(null);
    } catch {
      setEditError('تعذر حفظ التعديل. حاول مرة أخرى.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStop = async (drugId: string) => {
    if (!profile || busyDrugId) return;
    setBusyDrugId(drugId);
    try {
      await stopDrug(patientId, drugId, profile.displayName);
      const todayStr = getCairoDateString();
      const nowTs = Timestamp.now();
      onDrugsChange((prev) =>
        prev.map((d) =>
          d.id === drugId
            ? {
                ...d,
                status: 'stopped' as const,
                stoppedAt: todayStr,
                stoppedBy: profile.displayName,
                updatedBy: profile.displayName,
                updatedAt: nowTs
              }
            : d
        )
      );
    } finally {
      setBusyDrugId(null);
    }
  };

  const handleResume = async (drugId: string) => {
    if (!profile || busyDrugId) return;
    setBusyDrugId(drugId);
    try {
      await resumeDrug(patientId, drugId, profile.displayName);
      const nowTs = Timestamp.now();
      onDrugsChange((prev) =>
        prev.map((d) =>
          d.id === drugId
            ? {
                ...d,
                status: 'active' as const,
                stoppedAt: null,
                stoppedBy: null,
                adjustedAt: null,
                adjustedBy: null,
                adjustmentNote: null,
                updatedBy: profile.displayName,
                updatedAt: nowTs
              }
            : d
        )
      );
    } finally {
      setBusyDrugId(null);
    }
  };

  const handleDelete = async (drugId: string) => {
    if (busyDrugId) return;
    if (!window.confirm('هل أنت متأكد من حذف الدواء نهائياً من السجل؟')) return;
    setBusyDrugId(drugId);
    try {
      await deleteSubcollectionDoc(patientId, 'drugs', drugId);
      onDrugsChange((prev) => prev.filter((d) => d.id !== drugId));
    } finally {
      setBusyDrugId(null);
    }
  };

  const todayCairo = getCairoDateString();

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

      {/* Active Medications */}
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
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      بدأ: <span className="ltr-num font-semibold">{d.startedAt}</span> • بواسطة{' '}
                      {d.updatedBy}
                    </span>
                    {d.updatedByName && d.updatedAt && (
                      <span className="text-slate-400">
                        • آخر تعديل: {d.updatedByName} — {formatTimestampCairo(d.updatedAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyDrugId === d.id}
                    onClick={() => openEditDrugModal(d)}
                    title="تعديل الدواء / الجرعة"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-brand-300 dark:border-brand-800 text-brand-800 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/50 text-xs font-bold transition disabled:opacity-50"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    تعديل
                  </button>
                  <button
                    type="button"
                    disabled={busyDrugId === d.id}
                    onClick={() => handleStop(d.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition disabled:opacity-50"
                  >
                    <StopCircle className="w-4 h-4" />
                    إيقاف (D/C)
                  </button>
                  <button
                    type="button"
                    disabled={busyDrugId === d.id}
                    onClick={() => handleDelete(d.id)}
                    title="حذف الدواء"
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Adjusted & Stopped (D/C) Medication History */}
      {historyDrugs.length > 0 && (
        <section className="rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-600 dark:text-slate-300">
              سجل الأدوية المعدّلة والموقوفة (Adjusted &amp; D/C History)
            </h3>
            <span className="text-xs font-bold text-slate-500">{historyDrugs.length}</span>
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {historyDrugs.map((d) => {
              const isAdjusted = d.status === 'adjusted';
              return (
                <div
                  key={d.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 opacity-85"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 ltr-field">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          isAdjusted
                            ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isAdjusted ? 'Adjusted' : 'D/C'}
                      </span>
                      <span
                        className={`text-sm font-bold text-slate-600 dark:text-slate-300 ${
                          isAdjusted ? '' : 'line-through'
                        }`}
                      >
                        {d.name}
                      </span>
                      <span className="text-xs text-slate-500">
                        {d.dose} {d.route} {d.frequency}
                      </span>
                    </div>
                    {d.adjustmentNote && (
                      <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {d.adjustmentNote}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      بدأ: <span className="ltr-num">{d.startedAt}</span> •{' '}
                      {isAdjusted ? 'تعديل:' : 'أُوقف:'}{' '}
                      <span className="ltr-num font-semibold">
                        {d.adjustedAt || d.stoppedAt || '—'}
                      </span>
                      {d.adjustedBy || d.stoppedBy
                        ? ` (${d.adjustedBy || d.stoppedBy})`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyDrugId === d.id}
                      onClick={() => handleResume(d.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 text-xs font-bold transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      إعادة تفعيل
                    </button>
                    <button
                      type="button"
                      disabled={busyDrugId === d.id}
                      onClick={() => handleDelete(d.id)}
                      title="حذف الدواء"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Smart Edit Medication Modal (Same-Day Typo Fix vs Day 2+ Dose Adjustment) */}
      <Modal
        open={!!editingDrug}
        onClose={() => setEditingDrug(null)}
        title="تعديل الدواء / الجرعة"
        subtitle={
          editingDrug
            ? editingDrug.startedAt === todayCairo
              ? 'تم بدء الدواء اليوم — الوضع الافتراضي هو "تصحيح إدخال" بدون تكرار السجل.'
              : `بدأ الدواء بتاريخ ${editingDrug.startedAt} — الوضع الافتراضي هو "تعديل جرعة" لحفظ التسلسل العلاجي.`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveEditDrug} className="space-y-4">
          {/* Mode Toggle Pill */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditMode('typo')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition ${
                  editMode === 'typo'
                    ? 'bg-brand-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                تصحيح إدخال (Typo Fix)
              </button>
              <button
                type="button"
                onClick={() => setEditMode('adjust')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition ${
                  editMode === 'adjust'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                تعديل جرعة / خطة (Dose Adjustment)
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {editMode === 'typo'
                ? 'سيتم تحديث السجل الحالي مباشرة دون إنشاء سجل جديد أو نقله للسجل التاريخي.'
                : `سيتم أرشفة الجرعة القديمة بحالة "Adjusted" بتاريخ اليوم (${todayCairo}) وإنشاء دواء نشط جديد بالجرعة المعدّلة تلقائياً.`}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم الدواء (Drug Name) *
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الجرعة (Dose)
              </label>
              <input
                type="text"
                dir="ltr"
                value={editDose}
                onChange={(e) => setEditDose(e.target.value)}
                placeholder="e.g. 1 g / 40 mg"
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الطريقة (Route)
              </label>
              <select
                dir="ltr"
                value={editRoute}
                onChange={(e) => setEditRoute(e.target.value)}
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
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                التكرار (Freq)
              </label>
              <select
                dir="ltr"
                value={editFrequency}
                onChange={(e) => setEditFrequency(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
              >
                {DRUG_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {editMode === 'adjust' ? 'تاريخ بدء الجرعة الجديدة' : 'تاريخ البدء'}
              </label>
              <input
                type="date"
                dir="ltr"
                disabled={editMode === 'adjust'}
                value={editMode === 'adjust' ? todayCairo : editStartedAt}
                onChange={(e) => setEditStartedAt(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملاحظات (Notes)
            </label>
            <input
              type="text"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="مثال: تعديل الجرعة حسب eGFR / بعد الغسيل"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          {editError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {editError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingDrug(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className={`px-5 py-2 rounded-xl disabled:opacity-60 text-white text-sm font-bold transition ${
                editMode === 'adjust'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-brand-700 hover:bg-brand-800'
              }`}
            >
              {savingEdit
                ? 'جاري الحفظ...'
                : editMode === 'adjust'
                ? 'تأكيد تعديل الجرعة'
                : 'حفظ التصحيح'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
