import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, FlaskConical, Microscope, TestTube2, Trash2 } from 'lucide-react';
import { LabRecord } from '../../types';
import { getCairoDateString } from '../../utils/cairoTime';
import { compareLabTrend, getLabSeverity, normalizeNumericInput } from '../../utils/numeric';
import { addLabRecord, deleteSubcollectionDocAdmin } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  patientId: string;
  labs: LabRecord[];
}

const LAB_COLUMNS: { key: keyof LabRecord; label: string; trend?: boolean }[] = [
  { key: 'cr', label: 'Cr', trend: true },
  { key: 'urea', label: 'Urea' },
  { key: 'na', label: 'Na' },
  { key: 'k', label: 'K', trend: true },
  { key: 'ca', label: 'Ca' },
  { key: 'po4', label: 'PO4' },
  { key: 'pth', label: 'PTH' },
  { key: 'hb', label: 'Hb', trend: true },
  { key: 'tlc', label: 'TLC' },
  { key: 'plt', label: 'PLT' },
  { key: 'ph', label: 'pH' },
  { key: 'hco3', label: 'HCO3', trend: true },
  { key: 'pco2', label: 'pCO2' }
];

export const PatientLabsTab: React.FC<Props> = ({ patientId, labs }) => {
  const { profile, isAdmin } = useAuth();
  const [entryMode, setEntryMode] = useState<'panel' | 'urinalysis' | 'culture'>('panel');
  const [submitting, setSubmitting] = useState(false);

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

  const handleSavePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    const hasAny =
      Object.values(panelValues).some((v) => v.trim() !== '') || others.trim() !== '';
    if (!hasAny) return;

    setSubmitting(true);
    try {
      await addLabRecord(
        patientId,
        {
          recordType: 'panel',
          date: date || getCairoDateString(),
          cr: panelValues.cr ?? '',
          urea: panelValues.urea ?? '',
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
        },
        profile.displayName
      );
      setPanelValues({});
      setOthers('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveUrinalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!urineProtein && !urineRbc && !urinePus && !urineCasts && !urineSummary.trim()) return;

    setSubmitting(true);
    try {
      await addLabRecord(
        patientId,
        {
          recordType: 'urinalysis',
          date: urineDate || getCairoDateString(),
          urineProtein: urineProtein.trim(),
          urineRbc: urineRbc.trim(),
          urinePus: urinePus.trim(),
          urineCasts: urineCasts.trim(),
          urineSummary: urineSummary.trim()
        },
        profile.displayName
      );
      setUrineProtein('');
      setUrineRbc('');
      setUrinePus('');
      setUrineCasts('');
      setUrineSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCulture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!cultureSpecimen.trim() && !cultureOrganism.trim()) return;

    setSubmitting(true);
    try {
      await addLabRecord(
        patientId,
        {
          recordType: 'culture',
          date: cultureDate || getCairoDateString(),
          cultureSpecimen: cultureSpecimen.trim(),
          cultureOrganism: cultureOrganism.trim(),
          cultureSensitivity: cultureSensitivity.trim()
        },
        profile.displayName
      );
      setCultureSpecimen('');
      setCultureOrganism('');
      setCultureSensitivity('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLab = async (labId: string) => {
    if (!isAdmin) return;
    if (!window.confirm('حذف هذا السجل المعملي نهائياً؟')) return;
    await deleteSubcollectionDocAdmin(patientId, 'labs', labId);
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
      {/* Add Lab / Urinalysis / Culture Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            إضافة نتائج معامل / تحليل بول / مزرعة
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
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
                onClick={() => setEntryMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  entryMode === m.id
                    ? 'bg-brand-700 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {entryMode === 'panel' && (
          <form onSubmit={handleSavePanel} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              <div className="col-span-2 sm:col-span-2 lg:col-span-1">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  dir="ltr"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-bold"
                />
              </div>
              {LAB_COLUMNS.map((col) => (
                <div key={col.key}>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1 ltr-field">
                    {col.label}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={panelValues[col.key] ?? ''}
                    onChange={(e) =>
                      setPanelValues((prev) => ({
                        ...prev,
                        [col.key]: normalizeNumericInput(e.target.value)
                      }))
                    }
                    placeholder="—"
                    className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={others}
                onChange={(e) => setOthers(e.target.value)}
                placeholder="Others (Albumin, Bilirubin, INR, CRP, Lactate, Cl...)"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition shrink-0"
              >
                {submitting ? 'جاري الحفظ...' : 'حفظ المعامل'}
              </button>
            </div>
          </form>
        )}

        {entryMode === 'urinalysis' && (
          <form onSubmit={handleSaveUrinalysis} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  dir="ltr"
                  value={urineDate}
                  onChange={(e) => setUrineDate(e.target.value)}
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Protein / Alb
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={urineProtein}
                  onChange={(e) => setUrineProtein(e.target.value)}
                  placeholder="Nil / +1 / +3"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">RBCs</label>
                <input
                  type="text"
                  dir="ltr"
                  value={urineRbc}
                  onChange={(e) => setUrineRbc(e.target.value)}
                  placeholder="e.g. 15-20"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Pus Cells</label>
                <input
                  type="text"
                  dir="ltr"
                  value={urinePus}
                  onChange={(e) => setUrinePus(e.target.value)}
                  placeholder="e.g. Over 100"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Casts</label>
                <input
                  type="text"
                  dir="ltr"
                  value={urineCasts}
                  onChange={(e) => setUrineCasts(e.target.value)}
                  placeholder="Granular / RBC"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={urineSummary}
                onChange={(e) => setUrineSummary(e.target.value)}
                placeholder="ملاحظات إضافية (ACR / PCR / 24h urine protein...)"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shrink-0"
              >
                {submitting ? 'جاري الحفظ...' : 'حفظ تحليل البول'}
              </button>
            </div>
          </form>
        )}

        {entryMode === 'culture' && (
          <form onSubmit={handleSaveCulture} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  dir="ltr"
                  value={cultureDate}
                  onChange={(e) => setCultureDate(e.target.value)}
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                dir="ltr"
                value={cultureSensitivity}
                onChange={(e) => setCultureSensitivity(e.target.value)}
                placeholder="Sensitive to: Meropenem, Amikacin | Resistant to: ..."
                className="ltr-field flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shrink-0"
              >
                {submitting ? 'جاري الحفظ...' : 'حفظ المزرعة'}
              </button>
            </div>
          </form>
        )}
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
                  {isAdmin && <th className="py-2.5 px-2 font-bold">Del</th>}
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
                      <td className="py-2 px-3 min-w-[160px] text-slate-600 dark:text-slate-300">
                        {row.others && <div className="font-medium">{row.others}</div>}
                        <div className="text-[10px] text-slate-400" dir="rtl">
                          {row.updatedBy}
                        </div>
                      </td>
                      {isAdmin && (
                        <td className="py-2 px-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteLab(row.id)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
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
                  <div className="flex items-center justify-between text-xs">
                    <span className="ltr-num font-bold text-brand-700 dark:text-brand-400">
                      {u.date}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{u.updatedBy}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLab(u.id)}
                          className="text-rose-500 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {c.cultureSpecimen} • <span className="ltr-num text-brand-700 dark:text-brand-400">{c.date}</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{c.updatedBy}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLab(c.id)}
                          className="text-rose-500 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
