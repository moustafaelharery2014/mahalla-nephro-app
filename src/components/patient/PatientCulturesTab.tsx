import React, { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Microscope,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2
} from 'lucide-react';
import { CultureRecord, CultureStatus, LabRecord } from '../../types';
import { CULTURE_TYPES } from '../../utils/constants';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import {
  addCultureRecord,
  deleteSubcollectionDoc,
  updateCultureRecord
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';

interface Props {
  patientId: string;
  cultures: CultureRecord[];
  onCulturesChange: React.Dispatch<React.SetStateAction<CultureRecord[]>>;
  /** Legacy culture docs saved inside patients/{id}/labs with recordType === 'culture' */
  legacyCultureLabs?: LabRecord[];
  onLegacyLabDelete?: (labId: string) => void;
}

const CUSTOM_CULTURE_VALUE = '__custom__';

const STATUS_META: Record<
  CultureStatus,
  { label: string; arLabel: string; badgeClass: string; icon: React.ReactNode }
> = {
  pending: {
    label: 'Pending',
    arLabel: 'قيد الانتظار',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
    icon: <Clock className="w-3.5 h-3.5" />
  },
  positive: {
    label: 'Positive',
    arLabel: 'إيجابية',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
    icon: <ShieldAlert className="w-3.5 h-3.5" />
  },
  no_growth: {
    label: 'No Growth',
    arLabel: 'لا يوجد نمو',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />
  }
};

function sortCulturesDesc(list: CultureRecord[]): CultureRecord[] {
  return [...list].sort((a, b) => {
    const cmp = (b.sampleDate || '').localeCompare(a.sampleDate || '');
    if (cmp !== 0) return cmp;
    const ta = a.createdAt?.toMillis?.() ?? 0;
    const tb = b.createdAt?.toMillis?.() ?? 0;
    return tb - ta;
  });
}

export const PatientCulturesTab: React.FC<Props> = ({
  patientId,
  cultures,
  onCulturesChange,
  legacyCultureLabs = [],
  onLegacyLabDelete
}) => {
  const { profile } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCulture, setEditingCulture] = useState<CultureRecord | null>(null);
  const [selectedType, setSelectedType] = useState<string>(CULTURE_TYPES[0]);
  const [customName, setCustomName] = useState('');
  const [sampleDate, setSampleDate] = useState(() => getCairoDateString());
  const [status, setStatus] = useState<CultureStatus>('pending');
  const [organism, setOrganism] = useState('');
  const [sensitiveAntibiotics, setSensitiveAntibiotics] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => cultures.filter((c) => c.status === 'pending').length,
    [cultures]
  );

  const openAddModal = () => {
    setEditingCulture(null);
    setSelectedType(CULTURE_TYPES[0]);
    setCustomName('');
    setSampleDate(getCairoDateString());
    setStatus('pending');
    setOrganism('');
    setSensitiveAntibiotics('');
    setNotes('');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (c: CultureRecord) => {
    setEditingCulture(c);
    if (CULTURE_TYPES.includes(c.cultureName)) {
      setSelectedType(c.cultureName);
      setCustomName('');
    } else {
      setSelectedType(CUSTOM_CULTURE_VALUE);
      setCustomName(c.cultureName);
    }
    setSampleDate(c.sampleDate || getCairoDateString());
    setStatus(c.status || 'pending');
    setOrganism(c.organism ?? '');
    setSensitiveAntibiotics(c.sensitiveAntibiotics ?? '');
    setNotes(c.notes ?? '');
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || saving) return;

    const resolvedName =
      selectedType === CUSTOM_CULTURE_VALUE ? customName.trim().replace(/\s+/g, ' ') : selectedType;
    if (!resolvedName) {
      setError('يرجى كتابة اسم المزرعة.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const payload = {
        cultureName: resolvedName,
        sampleDate: sampleDate || getCairoDateString(),
        status,
        organism: organism.trim(),
        sensitiveAntibiotics: sensitiveAntibiotics.trim(),
        notes: notes.trim()
      };
      const nowTs = Timestamp.now();
      if (editingCulture) {
        await updateCultureRecord(patientId, editingCulture.id, payload, profile.displayName);
        onCulturesChange((prev) =>
          sortCulturesDesc(
            prev.map((item) =>
              item.id === editingCulture.id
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
        const newId = await addCultureRecord(patientId, payload, profile.displayName);
        const created: CultureRecord = {
          id: newId,
          ...payload,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onCulturesChange((prev) => sortCulturesDesc([created, ...prev]));
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ المزرعة. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cultureId: string) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف هذه المزرعة نهائياً؟')) return;
    setDeletingId(cultureId);
    try {
      await deleteSubcollectionDoc(patientId, 'cultures', cultureId);
      onCulturesChange((prev) => prev.filter((item) => item.id !== cultureId));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteLegacy = async (labId: string) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف سجل المزرعة القديم هذا نهائياً؟')) return;
    setDeletingId(labId);
    try {
      await deleteSubcollectionDoc(patientId, 'labs', labId);
      onLegacyLabDelete?.(labId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Microscope className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            المزارع والحساسية (Cultures — C&amp;S)
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800">
                <Clock className="w-3 h-3" />
                {pendingCount} قيد الانتظار
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تابع المزارع المعلّقة (Pending) وحدّث النتيجة والمضادات الحساسة بمجرد ظهورها.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold shadow-soft transition"
        >
          <Plus className="w-4 h-4" />
          إضافة مزرعة
        </button>
      </div>

      {/* Cultures List */}
      {cultures.length === 0 && legacyCultureLabs.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            لا توجد مزارع مسجلة لهذا المريض بعد.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {cultures.map((c) => {
            const meta = STATUS_META[c.status] ?? STATUS_META.pending;
            return (
              <article
                key={c.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 shadow-soft space-y-2.5 ${
                  c.status === 'pending'
                    ? 'border-amber-300/90 dark:border-amber-800/80'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="ltr-field text-sm sm:text-base font-extrabold text-slate-900 dark:text-white"
                      >
                        {c.cultureName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${meta.badgeClass}`}
                      >
                        {meta.icon}
                        <span>
                          {meta.arLabel} ({meta.label})
                        </span>
                      </span>
                      <span className="ltr-num px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                        {c.sampleDate}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      title="تعديل المزرعة"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === c.id}
                      onClick={() => handleDelete(c.id)}
                      title="حذف المزرعة"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {(c.organism || c.sensitiveAntibiotics) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {c.organism && (
                      <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/60 px-3 py-2">
                        <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          نوع الميكروب (Organism)
                        </div>
                        <div
                          dir="ltr"
                          className="ltr-field text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5"
                        >
                          {c.organism}
                        </div>
                      </div>
                    )}
                    {c.sensitiveAntibiotics && (
                      <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 px-3 py-2">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          المضادات الحساسة (Sensitive Antibiotics)
                        </div>
                        <div
                          dir="ltr"
                          className="ltr-field text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5 whitespace-pre-wrap"
                        >
                          {c.sensitiveAntibiotics}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {c.notes && (
                  <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 rounded-xl px-3 py-2 whitespace-pre-wrap">
                    <span className="font-bold text-slate-500">ملاحظات: </span>
                    {c.notes}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                  <span>بواسطة: {c.updatedBy}</span>
                  {c.updatedByName && c.updatedAt && (
                    <span>
                      آخر تعديل: {c.updatedByName} — {formatTimestampCairo(c.updatedAt)}
                    </span>
                  )}
                </div>
              </article>
            );
          })}

          {/* Legacy culture records saved previously inside labs subcollection */}
          {legacyCultureLabs.length > 0 && (
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                سجلات مزارع سابقة (Legacy Records)
              </div>
              {legacyCultureLabs.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {c.cultureSpecimen || 'Culture'} •{' '}
                      <span className="ltr-num text-brand-700 dark:text-brand-400">{c.date}</span>
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === c.id}
                      onClick={() => handleDeleteLegacy(c.id)}
                      title="حذف السجل القديم"
                      className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Culture Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCulture ? 'تعديل المزرعة (Edit Culture)' : 'إضافة مزرعة جديدة (Add Culture)'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Culture Type */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              نوع المزرعة (Culture Type) *
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {CULTURE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
              <option value={CUSTOM_CULTURE_VALUE}>مزرعة أخرى (اكتب الاسم)</option>
            </select>
          </div>

          {selectedType === CUSTOM_CULTURE_VALUE && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم المزرعة المخصص *
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="مثال: Peritoneal Dialysate C&S / BAL C&S"
                className="w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          )}

          {/* Sample Date + Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تاريخ العينة (Sample Date) *
              </label>
              <input
                type="date"
                dir="ltr"
                required
                value={sampleDate}
                onChange={(e) => setSampleDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                حالة النتيجة (Status)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['pending', 'positive', 'no_growth'] as CultureStatus[]).map((st) => {
                  const active = status === st;
                  const activeCls =
                    st === 'pending'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : st === 'positive'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-emerald-600 text-white border-emerald-600';
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold transition ${
                        active
                          ? activeCls
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Organism */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نوع الميكروب (Organism)
            </label>
            <input
              type="text"
              dir="ltr"
              value={organism}
              onChange={(e) => setOrganism(e.target.value)}
              placeholder="e.g. Klebsiella pneumoniae / E. coli / MRSA"
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>

          {/* Sensitive Antibiotics */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              المضادات الحساسة (Sensitive Antibiotics)
            </label>
            <textarea
              rows={2}
              dir="ltr"
              value={sensitiveAntibiotics}
              onChange={(e) => setSensitiveAntibiotics(e.target.value)}
              placeholder="e.g. Meropenem, Amikacin, Colistin (Resistant: Ceftriaxone, Cipro)"
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملاحظات إضافية — اختياري (Notes)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: MDR / ESBL / تمت استشارة مكافحة العدوى"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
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
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition"
            >
              {saving ? 'جاري الحفظ...' : editingCulture ? 'حفظ التعديلات' : 'حفظ المزرعة'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
