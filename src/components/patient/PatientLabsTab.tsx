import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FlaskConical,
  Microscope,
  Pencil,
  Plus,
  TestTube2,
  Trash2
} from 'lucide-react';
import { LabRecord, LabRecordType } from '../../types';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import { compareLabTrend, getLabSeverity, normalizeNumericInput } from '../../utils/numeric';
import {
  addLabRecord,
  deleteSubcollectionDoc,
  updateLabRecord
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';
import { UnitInput } from '../UnitInput';

interface Props {
  patientId: string;
  labs: LabRecord[];
}

const LAB_COLUMNS: {
  key: keyof LabRecord;
  label: string;
  unit?: string;
  placeholder: string;
  trend?: boolean;
}[] = [
  { key: 'cr', label: 'Cr', unit: 'mg/dL', placeholder: '2.1', trend: true },
  { key: 'urea', label: 'Urea', unit: 'mg/dL', placeholder: '110' },
  { key: 'rbs', label: 'RBS', unit: 'mg/dL', placeholder: '140' },
  { key: 'na', label: 'Na', unit: 'mEq/L', placeholder: '138' },
  { key: 'k', label: 'K', unit: 'mEq/L', placeholder: '4.5', trend: true },
  { key: 'ca', label: 'Ca', unit: 'mg/dL', placeholder: '8.8' },
  { key: 'po4', label: 'PO4', unit: 'mg/dL', placeholder: '4.5' },
  { key: 'pth', label: 'PTH', unit: 'pg/mL', placeholder: '250' },
  { key: 'hb', label: 'Hb', unit: 'g/dL', placeholder: '9.8', trend: true },
  { key: 'tlc', label: 'TLC', unit: '×10³/µL', placeholder: '8.5' },
  { key: 'plt', label: 'PLT', unit: '×10³/µL', placeholder: '220' },
  { key: 'ph', label: 'pH', placeholder: '7.36' },
  { key: 'hco3', label: 'HCO3', unit: 'mEq/L', placeholder: '20', trend: true },
  { key: 'pco2', label: 'pCO2', unit: 'mmHg', placeholder: '36' }
];

export const PatientLabsTab: React.FC<Props> = ({ patientId, labs }) => {
  const { profile } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<LabRecord | null>(null);
  const [entryMode, setEntryMode] = useState<LabRecordType>('panel');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Panel fields
  const [date, setDate] = useState(() => getCairoDateString());
  const [panelValues, setPanelValues] = useState<Record<string, string>>({});
  const [others, setOthers] = useState('');

  // Urinalysis fields
  const [urineDate, setUrineDate] = useState(() => getCairoDateString());
  const [urineProtein, setUrineProtein] = useState('');
  const [urineRbc, setUrineRbc] = useState('');
  const [urinePus, setUrinePus] = useState('');
  const [urineCasts, setUrineCasts] = useState('');
  const [urineSummary, setUrineSummary] = useState('');

  // Culture fields
  const [cultureDate, setCultureDate] = useState(() => getCairoDateString());
  const [cultureSpecimen, setCultureSpecimen] = useState('');
  const [cultureOrganism, setCultureOrganism] = useState('');
  const [cultureSensitivity, setCultureSensitivity] = useState('');

  const panelLabs = useMemo(
    () => labs.filter((l) => l.recordType === 'panel'),
    [labs]
  );
  const urinalysisLabs = useMemo(
    () => labs.filter((l) => l.recordType === 'urinalysis'),
    [labs]
  );
  const cultureLabs = useMemo(
    () => labs.filter((l) => l.recordType === 'culture'),
    [labs]
  );

  const openAddModal = (mode: LabRecordType = 'panel') => {
    setEditingLab(null);
    setEntryMode(mode);
    const today = getCairoDateString();
    setDate(today);
    setPanelValues({});
    setOthers('');
    setUrineDate(today);
    setUrineProtein('');
    setUrineRbc('');
    setUrinePus('');
    setUrineCasts('');
    setUrineSummary('');
    setCultureDate(today);
    setCultureSpecimen('');
    setCultureOrganism('');
    setCultureSensitivity('');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (record: LabRecord) => {
    setEditingLab(record);
    setEntryMode(record.recordType);
    setError(null);

    if (record.recordType === 'panel') {
      setDate(record.date || getCairoDateString());
      setPanelValues({
        cr: record.cr ?? '',
        urea: record.urea ?? '',
        rbs: record.rbs ?? '',
        na: record.na ?? '',
        k: record.k ?? '',
        ca: record.ca ?? '',
        po4: record.po4 ?? '',
        pth: record.pth ?? '',
        hb: record.hb ?? '',
        tlc: record.tlc ?? '',
        plt: record.plt ?? '',
        ph: record.ph ?? '',
        hco3: record.hco3 ?? '',
        pco2: record.pco2 ?? ''
      });
      setOthers(record.others ?? '');
    } else if (record.recordType === 'urinalysis') {
      setUrineDate(record.date || getCairoDateString());
      setUrineProtein(record.urineProtein ?? '');
      setUrineRbc(record.urineRbc ?? '');
      setUrinePus(record.urinePus ?? '');
      setUrineCasts(record.urineCasts ?? '');
      setUrineSummary(record.urineSummary ?? '');
    } else {
      setCultureDate(record.date || getCairoDateString());
      setCultureSpecimen(record.cultureSpecimen ?? '');
      setCultureOrganism(record.cultureOrganism ?? '');
      setCultureSensitivity(record.cultureSensitivity ?? '');
    }

    setModalOpen(true);
  };

  const handleSavePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    const hasAny =
      Object.values(panelValues).some((v) => v.trim() !== '') || others.trim() !== '';
    if (!hasAny) {
      setError('يرجى إدخال قيمة معملية واحدة على الأقل قبل الحفظ.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        recordType: 'panel' as const,
        date: date || getCairoDateString(),
        cr: panelValues.cr ?? '',
        urea: panelValues.urea ?? '',
        rbs: panelValues.rbs ?? '',
        na: panelValues.na ?? '',
        k: panelValues.k ?? '',
        ca: panelValues.ca ?? '',
        po4: panelValues.po4 ?? '',
        pth: panelValues.pth ?? '',
        hb: panelValues.hb ?? '',
        tlc: panelValues.tlc ?? '',
        plt: panelValues.plt ?? '',
        ph: panelValues.ph ?? '',
        hco3: panelValues.hco3 ?? '',
        pco2: panelValues.pco2 ?? '',
        others: others.trim()
      };
      if (editingLab) {
        await updateLabRecord(patientId, editingLab.id, payload, profile.displayName);
      } else {
        await addLabRecord(patientId, payload, profile.displayName);
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ نتائج المعامل. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveUrinalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!urineProtein && !urineRbc && !urinePus && !urineCasts && !urineSummary.trim()) {
      setError('يرجى إدخال نتيجة واحدة على الأقل لتحليل البول.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        recordType: 'urinalysis' as const,
        date: urineDate || getCairoDateString(),
        urineProtein: urineProtein.trim(),
        urineRbc: urineRbc.trim(),
        urinePus: urinePus.trim(),
        urineCasts: urineCasts.trim(),
        urineSummary: urineSummary.trim()
      };
      if (editingLab) {
        await updateLabRecord(patientId, editingLab.id, payload, profile.displayName);
      } else {
        await addLabRecord(patientId, payload, profile.displayName);
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ تحليل البول. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCulture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!cultureSpecimen.trim() && !cultureOrganism.trim()) {
      setError('يرجى إدخال نوع العينة أو الميكروب المعزول.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        recordType: 'culture' as const,
        date: cultureDate || getCairoDateString(),
        cultureSpecimen: cultureSpecimen.trim(),
        cultureOrganism: cultureOrganism.trim(),
        cultureSensitivity: cultureSensitivity.trim()
      };
      if (editingLab) {
        await updateLabRecord(patientId, editingLab.id, payload, profile.displayName);
      } else {
        await addLabRecord(patientId, payload, profile.displayName);
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ المزرعة. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLab = async (labId: string) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف هذا السجل المعملي نهائياً؟')) return;
    setDeletingId(labId);
    try {
      await deleteSubcollectionDoc(patientId, 'labs', labId);
    } finally {
      setDeletingId(null);
    }
  };

  const cellHighlight = (field: string, value?: string) => {
    const sev = getLabSeverity(field, value);
    if (sev === 'critical') {
      return 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200 font-extrabold';
    }
    if (sev === 'warning') {
      return 'bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-bold';
    }
    return 'text-slate-800 dark:text-slate-200';
  };

  return (
    <div className="space-y-5">
      {/* Quick Action Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            المعامل وتحليل البول والمزارع
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            يمكنك تعديل نتائج نفس اليوم لإضافة معامل متأخرة (مثل PTH أو ABG) دون تكرار السجل.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddModal('panel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold shadow-soft transition"
          >
            <Plus className="w-4 h-4" />
            إضافة معامل دم / ABG
          </button>
          <button
            type="button"
            onClick={() => openAddModal('urinalysis')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition"
          >
            <TestTube2 className="w-3.5 h-3.5 text-amber-600" />
            تحليل بول
          </button>
          <button
            type="button"
            onClick={() => openAddModal('culture')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition"
          >
            <Microscope className="w-3.5 h-3.5 text-cyanaccent-600" />
            مزرعة
          </button>
        </div>
      </div>

      {/* Date-Ordered Follow-Up Labs Table (LTR for numbers) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 dark:text-white">
            جدول متابعة المعامل (Labs Follow-Up)
          </h3>
          <div className="flex items-center gap-2 text-[11px] font-semibold">
            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
              قيمة حرجة (Critical)
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              قيمة غير طبيعية
            </span>
          </div>
        </div>

        {panelLabs.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد نتائج معامل مسجلة بعد.
          </p>
        ) : (
          <div className="overflow-x-auto" dir="ltr">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 font-bold sticky left-0 bg-slate-100 dark:bg-slate-950 z-10">
                    Date
                  </th>
                  {LAB_COLUMNS.map((col) => (
                    <th key={col.key} className="py-2.5 px-2.5 font-bold whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-bold">Others / By</th>
                  <th className="py-2.5 px-2.5 font-bold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {panelLabs.map((row, idx) => {
                  // panelLabs is sorted newest-first, so previous chronological entry is idx + 1
                  const prevRow = panelLabs[idx + 1];
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                    >
                      <td className="py-2.5 px-3 font-bold whitespace-nowrap sticky left-0 bg-white dark:bg-slate-900 border-r border-slate-200/70 dark:border-slate-800">
                        {row.date}
                      </td>
                      {LAB_COLUMNS.map((col) => {
                        const rawVal = String(row[col.key] ?? '');
                        const prevVal = prevRow ? String(prevRow[col.key] ?? '') : undefined;
                        const trend = col.trend ? compareLabTrend(rawVal, prevVal) : null;
                        return (
                          <td
                            key={col.key}
                            className={`py-2 px-2.5 whitespace-nowrap font-latin tabular-nums ${cellHighlight(
                              col.key,
                              rawVal
                            )}`}
                          >
                            {rawVal ? (
                              <span className="inline-flex items-center gap-0.5">
                                <span>{rawVal}</span>
                                {trend === 'up' && (
                                  <ArrowUp className="w-3 h-3 text-rose-500 shrink-0" />
                                )}
                                {trend === 'down' && (
                                  <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2 px-3 min-w-[180px] text-slate-600 dark:text-slate-300">
                        {row.others && <div className="font-medium">{row.others}</div>}
                        <div className="text-[10px] text-slate-400" dir="rtl">
                          {row.updatedBy}
                        </div>
                        {row.updatedByName && row.updatedAt && (
                          <div className="text-[10px] text-slate-400" dir="rtl">
                            آخر تعديل: {row.updatedByName} — {formatTimestampCairo(row.updatedAt)}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title="تعديل المعامل"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === row.id}
                            onClick={() => handleDeleteLab(row.id)}
                            title="حذف السجل"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dedicated Urinalysis & Cultures Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Urinalysis */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TestTube2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              تحليل البول (Urinalysis)
            </h3>
            <span className="text-xs font-bold text-slate-500">{urinalysisLabs.length}</span>
          </div>
          <div className="p-4 space-y-2.5">
            {urinalysisLabs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">لا توجد نتائج مسجلة.</p>
            ) : (
              urinalysisLabs.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="ltr-num font-bold text-brand-700 dark:text-brand-400">
                      {u.date}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{u.updatedBy}</span>
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        title="تعديل تحليل البول"
                        className="p-1 rounded text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/40"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === u.id}
                        onClick={() => handleDeleteLab(u.id)}
                        title="حذف تحليل البول"
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 ltr-field text-xs font-semibold">
                    {u.urineProtein && <span>Protein: {u.urineProtein}</span>}
                    {u.urineRbc && <span>RBCs: {u.urineRbc}</span>}
                    {u.urinePus && <span>Pus: {u.urinePus}</span>}
                    {u.urineCasts && <span>Casts: {u.urineCasts}</span>}
                  </div>
                  {u.urineSummary && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{u.urineSummary}</p>
                  )}
                  {u.updatedByName && u.updatedAt && (
                    <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                      آخر تعديل: {u.updatedByName} — {formatTimestampCairo(u.updatedAt)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Cultures */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Microscope className="w-4 h-4 text-cyanaccent-600 dark:text-cyanaccent-500" />
              المزارع والحساسية (Cultures)
            </h3>
            <span className="text-xs font-bold text-slate-500">{cultureLabs.length}</span>
          </div>
          <div className="p-4 space-y-2.5">
            {cultureLabs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">لا توجد مزارع مسجلة.</p>
            ) : (
              cultureLabs.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {c.cultureSpecimen} •{' '}
                      <span className="ltr-num text-brand-700 dark:text-brand-400">{c.date}</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{c.updatedBy}</span>
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        title="تعديل المزرعة"
                        className="p-1 rounded text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/40"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === c.id}
                        onClick={() => handleDeleteLab(c.id)}
                        title="حذف المزرعة"
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {c.cultureOrganism && (
                    <div className="ltr-field text-xs font-bold text-rose-700 dark:text-rose-300">
                      Organism: {c.cultureOrganism}
                    </div>
                  )}
                  {c.cultureSensitivity && (
                    <div className="ltr-field text-xs text-slate-600 dark:text-slate-300">
                      {c.cultureSensitivity}
                    </div>
                  )}
                  {c.updatedByName && c.updatedAt && (
                    <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                      آخر تعديل: {c.updatedByName} — {formatTimestampCairo(c.updatedAt)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Add / Edit Lab Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingLab
            ? entryMode === 'panel'
              ? 'تعديل نتائج المعامل (Blood Panel / ABG)'
              : entryMode === 'urinalysis'
              ? 'تعديل تحليل البول (Urinalysis)'
              : 'تعديل المزرعة والحساسية (Culture)'
            : 'إضافة نتائج معامل / تحليل بول / مزرعة'
        }
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Type Switcher (hidden when editing an existing record) */}
          {!editingLab && (
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'panel', label: 'معامل الدم / ABG' },
                  { id: 'urinalysis', label: 'تحليل البول' },
                  { id: 'culture', label: 'المزارع' }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setEntryMode(m.id);
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
                    entryMode === m.id
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {entryMode === 'panel' && (
            <form onSubmit={handleSavePanel} className="space-y-4">
              <div className="max-w-xs">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  تاريخ العينة (Date)
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {LAB_COLUMNS.map((col) => (
                  <UnitInput
                    key={col.key}
                    compact
                    label={col.label}
                    unit={col.unit}
                    placeholder={col.placeholder}
                    inputMode="decimal"
                    value={panelValues[col.key] ?? ''}
                    onChange={(val) =>
                      setPanelValues((prev) => ({
                        ...prev,
                        [col.key]: normalizeNumericInput(val)
                      }))
                    }
                  />
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  معامل إضافية (Others: Albumin, Cl, Bilirubin, INR, CRP, Lactate...)
                </label>
                <input
                  type="text"
                  value={others}
                  onChange={(e) => setOthers(e.target.value)}
                  placeholder="Albumin 3.1, Cl 102, INR 1.2..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                />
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
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition"
                >
                  {submitting ? 'جاري الحفظ...' : editingLab ? 'حفظ التعديلات' : 'حفظ المعامل'}
                </button>
              </div>
            </form>
          )}

          {entryMode === 'urinalysis' && (
            <form onSubmit={handleSaveUrinalysis} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تاريخ التحليل (Date)
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={urineDate}
                    onChange={(e) => setUrineDate(e.target.value)}
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Protein / Albumin
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={urineProtein}
                    onChange={(e) => setUrineProtein(e.target.value)}
                    placeholder="Nil / +1 / +3"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    RBCs (/HPF)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={urineRbc}
                    onChange={(e) => setUrineRbc(e.target.value)}
                    placeholder="e.g. 15-20"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Pus Cells (/HPF)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={urinePus}
                    onChange={(e) => setUrinePus(e.target.value)}
                    placeholder="e.g. Over 100"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Casts
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={urineCasts}
                    onChange={(e) => setUrineCasts(e.target.value)}
                    placeholder="Granular / RBC"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات إضافية (ACR / PCR / 24h Urine Protein)
                </label>
                <input
                  type="text"
                  value={urineSummary}
                  onChange={(e) => setUrineSummary(e.target.value)}
                  placeholder="ACR / PCR / 24h urine protein..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                />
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
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {submitting
                    ? 'جاري الحفظ...'
                    : editingLab
                    ? 'حفظ التعديلات'
                    : 'حفظ تحليل البول'}
                </button>
              </div>
            </form>
          )}

          {entryMode === 'culture' && (
            <form onSubmit={handleSaveCulture} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تاريخ المزرعة (Date)
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={cultureDate}
                    onChange={(e) => setCultureDate(e.target.value)}
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نوع العينة (Specimen) *
                  </label>
                  <input
                    type="text"
                    required
                    value={cultureSpecimen}
                    onChange={(e) => setCultureSpecimen(e.target.value)}
                    placeholder="Blood / Urine / Sputum / Catheter tip"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    الميكروب المعزول (Organism)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cultureOrganism}
                    onChange={(e) => setCultureOrganism(e.target.value)}
                    placeholder="e.g. Klebsiella / No growth"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الحساسية للمضادات الحيوية (Sensitivity / Resistance)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={cultureSensitivity}
                  onChange={(e) => setCultureSensitivity(e.target.value)}
                  placeholder="Sensitive to: Meropenem, Amikacin | Resistant to: ..."
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                />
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
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {submitting ? 'جاري الحفظ...' : editingLab ? 'حفظ التعديلات' : 'حفظ المزرعة'}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
};
