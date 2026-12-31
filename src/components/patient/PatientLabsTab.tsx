import React, { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  FlaskConical,
  Pencil,
  Plus,
  RotateCcw,
  TestTube2,
  Trash2,
  X
} from 'lucide-react';
import { LabRecord, Patient } from '../../types';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import { compareLabTrend, getLabSeverity, normalizeNumericInput } from '../../utils/numeric';
import {
  cleanLabName,
  collectPatientCustomLabNames,
  CORE_LAB_COLUMNS,
  getCustomLabMeta,
  getLabCellValue,
  getOrderedLabColumns,
  LabColumnMeta,
  QUICK_PICK_LABS,
  resolveCustomLabName
} from '../../utils/labs';
import {
  addLabRecord,
  deleteSubcollectionDoc,
  updateLabRecord,
  updatePatientLabColumnOrder
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';
import { UnitInput } from '../UnitInput';

interface Props {
  patient: Patient;
  labs: LabRecord[];
  onLabsChange: React.Dispatch<React.SetStateAction<LabRecord[]>>;
  onColumnOrderSaved?: (order: string[]) => void;
}

type ActiveLabEntryMode = 'panel' | 'urinalysis';

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٫': '.'
};

function normalizeCustomLabValue(raw: string): string {
  return raw.replace(/[٠-٩۰-۹٫]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch);
}

function sortLabsDesc(list: LabRecord[]): LabRecord[] {
  return [...list].sort((a, b) => {
    const cmp = (b.date || '').localeCompare(a.date || '');
    if (cmp !== 0) return cmp;
    const ta = a.createdAt?.toMillis?.() ?? 0;
    const tb = b.createdAt?.toMillis?.() ?? 0;
    return tb - ta;
  });
}

export const PatientLabsTab: React.FC<Props> = ({
  patient,
  labs,
  onLabsChange,
  onColumnOrderSaved
}) => {
  const { profile } = useAuth();
  const patientId = patient.id;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<LabRecord | null>(null);
  const [entryMode, setEntryMode] = useState<ActiveLabEntryMode>('panel');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Panel core + dynamic custom labs state
  const [date, setDate] = useState(() => getCairoDateString());
  const [panelValues, setPanelValues] = useState<Record<string, string>>({});
  const [customLabValues, setCustomLabValues] = useState<Record<string, string>>({});
  const [sessionCustomNames, setSessionCustomNames] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customLabDraft, setCustomLabDraft] = useState('');
  const [pickerFeedback, setPickerFeedback] = useState<string | null>(null);
  const [legacyOthers, setLegacyOthers] = useState('');

  // Urinalysis fields
  const [urineDate, setUrineDate] = useState(() => getCairoDateString());
  const [urineProtein, setUrineProtein] = useState('');
  const [urineRbc, setUrineRbc] = useState('');
  const [urinePus, setUrinePus] = useState('');
  const [urineCasts, setUrineCasts] = useState('');
  const [urineSummary, setUrineSummary] = useState('');

  // Column Reorder modal state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [draftOrderCols, setDraftOrderCols] = useState<LabColumnMeta[]>([]);
  const [savingOrder, setSavingOrder] = useState(false);

  const panelLabs = useMemo(() => labs.filter((l) => l.recordType === 'panel'), [labs]);
  const urinalysisLabs = useMemo(() => labs.filter((l) => l.recordType === 'urinalysis'), [labs]);

  // All unique custom lab names already recorded across this patient's lab history
  const patientCustomLabNames = useMemo(
    () => collectPatientCustomLabNames(panelLabs),
    [panelLabs]
  );

  // Ordered table columns (respects patient.labColumnOrder, auto-appends new custom columns)
  const orderedColumns = useMemo(
    () => getOrderedLabColumns(patient.labColumnOrder, patientCustomLabNames),
    [patient.labColumnOrder, patientCustomLabNames]
  );

  // Combined custom lab names active inside the Add/Edit modal
  const modalCustomNames = useMemo(() => {
    const out: string[] = [...patientCustomLabNames];
    const seen = new Set(out.map((n) => n.toLowerCase()));
    for (const name of sessionCustomNames) {
      const cleaned = cleanLabName(name);
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        out.push(cleaned);
      }
    }
    return out;
  }, [patientCustomLabNames, sessionCustomNames]);

  const hasAnyLegacyOthers = useMemo(
    () => panelLabs.some((row) => Boolean(row.others?.trim())),
    [panelLabs]
  );

  const openAddModal = (mode: ActiveLabEntryMode = 'panel') => {
    setEditingLab(null);
    setEntryMode(mode);
    const today = getCairoDateString();
    setDate(today);
    setPanelValues({});
    setCustomLabValues({});
    setSessionCustomNames([]);
    setPickerOpen(false);
    setCustomLabDraft('');
    setPickerFeedback(null);
    setLegacyOthers('');
    setUrineDate(today);
    setUrineProtein('');
    setUrineRbc('');
    setUrinePus('');
    setUrineCasts('');
    setUrineSummary('');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (record: LabRecord) => {
    setEditingLab(record);
    setEntryMode(record.recordType === 'urinalysis' ? 'urinalysis' : 'panel');
    setError(null);
    setPickerOpen(false);
    setCustomLabDraft('');
    setPickerFeedback(null);

    if (record.recordType === 'urinalysis') {
      setUrineDate(record.date || getCairoDateString());
      setUrineProtein(record.urineProtein ?? '');
      setUrineRbc(record.urineRbc ?? '');
      setUrinePus(record.urinePus ?? '');
      setUrineCasts(record.urineCasts ?? '');
      setUrineSummary(record.urineSummary ?? '');
    } else {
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
      const existingCustom: Record<string, string> = {};
      if (record.customLabs) {
        for (const [k, v] of Object.entries(record.customLabs)) {
          const { canonicalName } = resolveCustomLabName(k, patientCustomLabNames);
          if (canonicalName) {
            existingCustom[canonicalName] = v;
          }
        }
      }
      setCustomLabValues(existingCustom);
      setSessionCustomNames(Object.keys(existingCustom));
      setLegacyOthers(record.others ?? '');
    }

    setModalOpen(true);
  };

  const handleAddDynamicLab = (rawName: string) => {
    const { canonicalName, matchedCoreKey } = resolveCustomLabName(rawName, modalCustomNames);
    if (!canonicalName) return;

    if (matchedCoreKey) {
      setPickerFeedback(`تحليل ${canonicalName} موجود بالفعل ضمن الأعمدة الأساسية بالأعلى.`);
      return;
    }

    const alreadyActive = modalCustomNames.some(
      (n) => n.toLowerCase() === canonicalName.toLowerCase()
    );
    if (alreadyActive) {
      setPickerFeedback(`تحليل ${canonicalName} مضاف بالفعل لهذا المريض.`);
      return;
    }

    setSessionCustomNames((prev) => [...prev, canonicalName]);
    setCustomLabDraft('');
    setPickerFeedback(`تمت إضافة عمود «${canonicalName}» — يمكنك إدخال القيمة الآن.`);
  };

  const handleRemoveSessionCustomLab = (name: string) => {
    const inHistory = patientCustomLabNames.some((n) => n.toLowerCase() === name.toLowerCase());
    if (inHistory) return;
    setSessionCustomNames((prev) => prev.filter((n) => n.toLowerCase() !== name.toLowerCase()));
    setCustomLabValues((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleSavePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;

    const cleanedCustomLabs: Record<string, string> = {};
    for (const name of modalCustomNames) {
      const val = (customLabValues[name] ?? '').trim();
      if (val !== '') {
        cleanedCustomLabs[name] = val;
      }
    }

    const hasCore = Object.values(panelValues).some((v) => v.trim() !== '');
    const hasCustom = Object.keys(cleanedCustomLabs).length > 0;
    const hasLegacy = legacyOthers.trim() !== '';

    if (!hasCore && !hasCustom && !hasLegacy) {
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
        customLabs: cleanedCustomLabs,
        others: legacyOthers.trim()
      };
      const nowTs = Timestamp.now();
      if (editingLab) {
        await updateLabRecord(patientId, editingLab.id, payload, profile.displayName);
        onLabsChange((prev) =>
          sortLabsDesc(
            prev.map((item) =>
              item.id === editingLab.id
                ? {
                    ...item,
                    ...payload,
                    updatedBy: profile.displayName,
                    updatedByName: profile.displayName,
                    updatedAt: nowTs
                  }
                : item
            )
          )
        );
      } else {
        const newId = await addLabRecord(patientId, payload, profile.displayName);
        const created: LabRecord = {
          id: newId,
          ...payload,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onLabsChange((prev) => sortLabsDesc([created, ...prev]));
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
      const nowTs = Timestamp.now();
      if (editingLab) {
        await updateLabRecord(patientId, editingLab.id, payload, profile.displayName);
        onLabsChange((prev) =>
          sortLabsDesc(
            prev.map((item) =>
              item.id === editingLab.id
                ? {
                    ...item,
                    ...payload,
                    updatedBy: profile.displayName,
                    updatedByName: profile.displayName,
                    updatedAt: nowTs
                  }
                : item
            )
          )
        );
      } else {
        const newId = await addLabRecord(patientId, payload, profile.displayName);
        const created: LabRecord = {
          id: newId,
          ...payload,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onLabsChange((prev) => sortLabsDesc([created, ...prev]));
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ تحليل البول. حاول مرة أخرى.');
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
      onLabsChange((prev) => prev.filter((item) => item.id !== labId));
    } finally {
      setDeletingId(null);
    }
  };

  // Column ordering modal handlers
  const openOrderModal = () => {
    setDraftOrderCols([...orderedColumns]);
    setOrderModalOpen(true);
  };

  const moveOrderCol = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftOrderCols.length) return;
    setDraftOrderCols((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const resetDefaultOrder = () => {
    setDraftOrderCols(getOrderedLabColumns(undefined, patientCustomLabNames));
  };

  const handleSaveColumnOrder = async () => {
    if (!profile || savingOrder) return;
    setSavingOrder(true);
    try {
      const nextOrder = draftOrderCols.map((c) => c.id);
      await updatePatientLabColumnOrder(patientId, nextOrder, profile.displayName);
      onColumnOrderSaved?.(nextOrder);
      setOrderModalOpen(false);
    } finally {
      setSavingOrder(false);
    }
  };

  const cellHighlight = (col: LabColumnMeta, value?: string) => {
    if (col.isCustom || !col.coreKey) return 'text-slate-800 dark:text-slate-200';
    const sev = getLabSeverity(col.coreKey, value);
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
            التحاليل المعملية وتحليل البول
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            أضف أي تحليل مخصص كعمود مستقل للمقارنة الرأسية، ورتّب الأعمدة حسب أولوية الحالة.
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
        </div>
      </div>

      {/* Date-Ordered Follow-Up Labs Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900 dark:text-white">
              جدول متابعة التحاليل (Labs Follow-Up)
            </h3>
            {patientCustomLabNames.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
                +{patientCustomLabNames.length} مخصص
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openOrderModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
              ترتيب الأعمدة
            </button>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                قيمة حرجة
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                غير طبيعية
              </span>
            </div>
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
                  {orderedColumns.map((col) => (
                    <th
                      key={col.id}
                      className={`py-2.5 px-2.5 font-bold whitespace-nowrap ${
                        col.isCustom
                          ? 'text-brand-800 dark:text-brand-300 bg-brand-50/50 dark:bg-brand-950/30'
                          : ''
                      }`}
                    >
                      <div>{col.label}</div>
                      {col.unit && (
                        <div className="text-[9px] font-medium text-slate-400">{col.unit}</div>
                      )}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                    {hasAnyLegacyOthers ? 'Notes / By' : 'By'}
                  </th>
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
                      {orderedColumns.map((col) => {
                        const rawVal = getLabCellValue(row, col);
                        const prevVal = prevRow ? getLabCellValue(prevRow, col) : undefined;
                        const trend = col.trend ? compareLabTrend(rawVal, prevVal) : null;
                        return (
                          <td
                            key={col.id}
                            className={`py-2 px-2.5 whitespace-nowrap font-latin tabular-nums ${cellHighlight(
                              col,
                              rawVal
                            )} ${
                              col.isCustom ? 'bg-brand-50/20 dark:bg-brand-950/15' : ''
                            }`}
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
                      <td className="py-2 px-3 min-w-[150px] text-slate-600 dark:text-slate-300">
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

      {/* Dedicated Urinalysis Section */}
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

      {/* Add / Edit Lab Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingLab
            ? entryMode === 'panel'
              ? 'تعديل نتائج المعامل (Blood Panel / ABG)'
              : 'تعديل تحليل البول (Urinalysis)'
            : 'إضافة نتائج معامل / تحليل بول'
        }
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {!editingLab && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'panel', label: 'معامل الدم / ABG' },
                  { id: 'urinalysis', label: 'تحليل البول' }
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

              {/* Core Lab Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {CORE_LAB_COLUMNS.map((col) => (
                  <UnitInput
                    key={col.id}
                    compact
                    label={col.label}
                    unit={col.unit}
                    placeholder={col.placeholder}
                    inputMode="decimal"
                    value={panelValues[col.coreKey!] ?? ''}
                    onChange={(val) =>
                      setPanelValues((prev) => ({
                        ...prev,
                        [col.coreKey!]: normalizeNumericInput(val)
                      }))
                    }
                  />
                ))}
              </div>

              {/* Dynamic Custom Lab Columns Section */}
              <div className="rounded-2xl border border-brand-200/80 dark:border-brand-900/70 bg-brand-50/30 dark:bg-brand-950/20 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-brand-900 dark:text-brand-200">
                      تحاليل إضافية مخصصة (أعمدة مقارنة)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      كل تحليل يضاف هنا يصبح عموداً مستقلاً للمريض ويظهر تلقائياً في الإدخالات القادمة.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen((prev) => !prev);
                      setPickerFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة تحليل
                  </button>
                </div>

                {/* Quick-pick + free-text custom lab panel */}
                {pickerOpen && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      اختر من التحاليل الشائعة (Nephrology / ICU):
                    </div>
                    <div className="flex flex-wrap gap-1.5" dir="ltr">
                      {QUICK_PICK_LABS.map((preset) => {
                        const isCore = Boolean(preset.coreKey);
                        const isAdded =
                          isCore ||
                          modalCustomNames.some(
                            (n) => n.toLowerCase() === preset.name.toLowerCase()
                          );
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => handleAddDynamicLab(preset.name)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                              isAdded
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand-500 hover:text-brand-700 dark:hover:text-brand-300'
                            }`}
                          >
                            {isAdded ? (
                              <Check className="w-3 h-3 shrink-0" />
                            ) : (
                              <Plus className="w-3 h-3 shrink-0" />
                            )}
                            <span>{preset.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        تحليل آخر — اكتب الاسم
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customLabDraft}
                          onChange={(e) => setCustomLabDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddDynamicLab(customLabDraft);
                            }
                          }}
                          placeholder="مثال: Lactate / C3 / C4 / ANA / Anti-dsDNA"
                          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddDynamicLab(customLabDraft)}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition shrink-0"
                        >
                          إضافة
                        </button>
                      </div>
                    </div>

                    {pickerFeedback && (
                      <div className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                        {pickerFeedback}
                      </div>
                    )}
                  </div>
                )}

                {/* Active custom lab inputs for this patient */}
                {modalCustomNames.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {modalCustomNames.map((name) => {
                      const meta = getCustomLabMeta(name);
                      const isRemovable = !patientCustomLabNames.some(
                        (n) => n.toLowerCase() === name.toLowerCase()
                      );
                      return (
                        <div key={name} className="relative">
                          <UnitInput
                            compact
                            label={meta.label}
                            unit={meta.unit}
                            placeholder={meta.placeholder}
                            inputMode="text"
                            value={customLabValues[name] ?? ''}
                            onChange={(val) =>
                              setCustomLabValues((prev) => ({
                                ...prev,
                                [name]: normalizeCustomLabValue(val)
                              }))
                            }
                          />
                          {isRemovable && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSessionCustomLab(name)}
                              title="إزالة الحقل"
                              className="absolute left-0 top-0 p-0.5 rounded text-slate-400 hover:text-rose-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Legacy Others text field (shown only if editing a legacy record that already contains others text) */}
              {editingLab && editingLab.others?.trim() && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ملاحظات معملية قديمة (Legacy Others)
                  </label>
                  <input
                    type="text"
                    value={legacyOthers}
                    onChange={(e) => setLegacyOthers(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                  />
                </div>
              )}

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
        </div>
      </Modal>

      {/* Per-Patient Lab Column Reordering Modal */}
      <Modal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title="ترتيب أعمدة جدول التحاليل"
        subtitle="حرّك التحاليل الأهم لهذه الحالة لأعلى لتظهر أولاً في الجدول وفي الورقة المطبوعة (PDF)."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetDefaultOrder}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-brand-700 dark:hover:text-brand-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              إعادة للترتيب الافتراضي
            </button>
          </div>

          <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
            {draftOrderCols.map((col, idx) => (
              <div
                key={col.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="ltr-num text-[11px] font-bold text-slate-400 w-5 text-center shrink-0">
                    {idx + 1}
                  </span>
                  <span
                    dir="ltr"
                    className="ltr-field text-sm font-extrabold text-slate-900 dark:text-white truncate"
                  >
                    {col.label}
                  </span>
                  {col.unit && (
                    <span dir="ltr" className="text-[10px] font-semibold text-slate-400">
                      ({col.unit})
                    </span>
                  )}
                  {col.isCustom && (
                    <span className="px-1.5 py-0.5 rounded bg-brand-100 dark:bg-brand-900/50 text-brand-800 dark:text-brand-300 text-[10px] font-bold">
                      مخصص
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOrderCol(idx, -1)}
                    aria-label="تحريك لأعلى"
                    className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-brand-50 dark:hover:bg-brand-950/50 disabled:opacity-30 transition"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draftOrderCols.length - 1}
                    onClick={() => moveOrderCol(idx, 1)}
                    aria-label="تحريك لأسفل"
                    className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-brand-50 dark:hover:bg-brand-950/50 disabled:opacity-30 transition"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={savingOrder}
              onClick={handleSaveColumnOrder}
              className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition"
            >
              {savingOrder ? 'جاري الحفظ...' : 'حفظ الترتيب'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
