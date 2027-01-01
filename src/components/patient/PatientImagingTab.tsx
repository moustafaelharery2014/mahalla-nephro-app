import React, { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { CheckCircle2, Clock, Pencil, Plus, Scan, ScanLine, Trash2 } from 'lucide-react';
import {
  ImagingContrast,
  ImagingRecord,
  ImagingStatus,
  Patient
} from '../../types';
import {
  IMAGING_CONTRAST_OPTIONS,
  IMAGING_STUDY_TYPES,
  imagingRequiresContrast,
  isUltrasoundStudy
} from '../../utils/constants';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import {
  addImagingRecord,
  deleteSubcollectionDoc,
  updateImagingRecord
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';

interface Props {
  patient: Patient;
  imagingStudies: ImagingRecord[];
  onImagingChange: React.Dispatch<React.SetStateAction<ImagingRecord[]>>;
  onEditInitialImaging?: () => void;
}

const CUSTOM_IMAGING_VALUE = '__custom__';
const PRIMARY_US_STUDY = 'Pelvi-abdominal & Renal U/S';

function sortImagingDesc(list: ImagingRecord[]): ImagingRecord[] {
  return [...list].sort((a, b) => {
    const cmp = (b.date || '').localeCompare(a.date || '');
    if (cmp !== 0) return cmp;
    const ta = a.createdAt?.toMillis?.() ?? 0;
    const tb = b.createdAt?.toMillis?.() ?? 0;
    return tb - ta;
  });
}

export const PatientImagingTab: React.FC<Props> = ({
  patient,
  imagingStudies,
  onImagingChange,
  onEditInitialImaging
}) => {
  const { profile } = useAuth();
  const patientId = patient.id;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudy, setEditingStudy] = useState<ImagingRecord | null>(null);
  const [selectedStudy, setSelectedStudy] = useState<string>(PRIMARY_US_STUDY);
  const [customStudy, setCustomStudy] = useState('');
  const [contrast, setContrast] = useState<ImagingContrast>('Without Contrast');
  const [date, setDate] = useState(() => getCairoDateString());
  const [status, setStatus] = useState<ImagingStatus>('done');
  const [findings, setFindings] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => imagingStudies.filter((s) => s.status === 'pending').length,
    [imagingStudies]
  );

  const resolvedStudyName =
    selectedStudy === CUSTOM_IMAGING_VALUE
      ? customStudy.trim().replace(/\s+/g, ' ')
      : selectedStudy;

  const showContrastSelector = imagingRequiresContrast(resolvedStudyName);
  const isUsSelected = isUltrasoundStudy(resolvedStudyName);

  const openAddModal = (defaultStudy: string = PRIMARY_US_STUDY) => {
    setEditingStudy(null);
    setSelectedStudy(defaultStudy);
    setCustomStudy('');
    setContrast('Without Contrast');
    setDate(getCairoDateString());
    setStatus('done');
    setFindings('');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (study: ImagingRecord) => {
    setEditingStudy(study);
    if (IMAGING_STUDY_TYPES.includes(study.studyType)) {
      setSelectedStudy(study.studyType);
      setCustomStudy('');
    } else {
      setSelectedStudy(CUSTOM_IMAGING_VALUE);
      setCustomStudy(study.studyType);
    }
    setContrast(study.contrast === 'With Contrast' ? 'With Contrast' : 'Without Contrast');
    setDate(study.date || getCairoDateString());
    setStatus(study.status || 'done');
    setFindings(study.findings ?? '');
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || saving) return;

    if (!resolvedStudyName) {
      setError('يرجى كتابة اسم الأشعة.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const payload = {
        studyType: resolvedStudyName,
        contrast: imagingRequiresContrast(resolvedStudyName) ? contrast : ('' as const),
        date: date || getCairoDateString(),
        status,
        findings: findings.trim()
      };
      const nowTs = Timestamp.now();
      if (editingStudy) {
        await updateImagingRecord(patientId, editingStudy.id, payload, profile.displayName);
        onImagingChange((prev) =>
          sortImagingDesc(
            prev.map((item) =>
              item.id === editingStudy.id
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
        const newId = await addImagingRecord(patientId, payload, profile.displayName);
        const created: ImagingRecord = {
          id: newId,
          ...payload,
          updatedBy: profile.displayName,
          createdAt: nowTs,
          updatedAt: nowTs
        };
        onImagingChange((prev) => sortImagingDesc([created, ...prev]));
      }
      setModalOpen(false);
    } catch {
      setError('تعذر حفظ الأشعة. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (studyId: string) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف هذا الفحص الإشعاعي نهائياً؟')) return;
    setDeletingId(studyId);
    try {
      await deleteSubcollectionDoc(patientId, 'imaging', studyId);
      onImagingChange((prev) => prev.filter((item) => item.id !== studyId));
    } finally {
      setDeletingId(null);
    }
  };

  const hasInitialImaging = Boolean(
    patient.initialImagingType?.trim() || patient.initialImagingFindings?.trim()
  );
  const hasLegacyNotes =
    patient.ultrasoundNotes.length > 0 || patient.otherRadiologyNotes.length > 0;

  return (
    <div className="space-y-4">
      {/* Header & Quick Add Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Scan className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            الأشعات والفحوصات التصويرية (Imaging)
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800">
                <Clock className="w-3 h-3" />
                {pendingCount} قيد الانتظار
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            سجّل فحوصات السونار (U/S) والدوبلر والأشعة المقطعية والرنين مع تحديد الصبغة وحالة التقرير.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddModal(PRIMARY_US_STUDY)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold shadow-soft transition"
          >
            <Plus className="w-4 h-4" />
            <span dir="ltr" className="ltr-field">Pelvi-abdominal &amp; Renal U/S</span>
          </button>
          <button
            type="button"
            onClick={() => openAddModal(IMAGING_STUDY_TYPES[0])}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-300 dark:border-brand-800 bg-brand-50/70 dark:bg-brand-950/40 text-brand-800 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/50 text-xs sm:text-sm font-bold transition"
          >
            <Plus className="w-4 h-4" />
            إضافة أشعة
          </button>
        </div>
      </div>

      {/* Imaging Records */}
      {imagingStudies.length === 0 && !hasInitialImaging && !hasLegacyNotes ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            لا توجد أشعات مسجلة لهذا المريض بعد.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Pinned Initial Imaging / ER POCUS card for side-by-side comparison with formal inpatient scans */}
          {hasInitialImaging && (
            <article className="rounded-2xl bg-teal-50/60 dark:bg-teal-950/25 border-2 border-teal-300/90 dark:border-teal-800/80 p-4 shadow-soft space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-600 text-white shadow-xs">
                    <ScanLine className="w-3 h-3" />
                    Initial / الاستقبال
                  </span>
                  <span
                    dir="ltr"
                    className="ltr-field text-sm sm:text-base font-extrabold text-slate-900 dark:text-white"
                  >
                    {patient.initialImagingType || 'Initial Imaging'}
                  </span>
                  {patient.initialImagingContrast && (
                    <span
                      dir="ltr"
                      className={`ltr-field px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        patient.initialImagingContrast === 'With Contrast'
                          ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                          : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
                      }`}
                    >
                      {patient.initialImagingContrast}
                    </span>
                  )}
                  <span className="ltr-num px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-teal-200 dark:border-teal-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {patient.admissionDate}
                  </span>
                </div>

                {onEditInitialImaging && (
                  <button
                    type="button"
                    onClick={onEditInitialImaging}
                    title="تعديل الأشعة الأولية"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-xs font-bold transition shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    تعديل
                  </button>
                )}
              </div>

              {patient.initialImagingFindings && (
                <div className="rounded-xl bg-white/90 dark:bg-slate-950/70 border border-teal-200/80 dark:border-teal-900/60 p-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {patient.initialImagingFindings}
                </div>
              )}
            </article>
          )}

          {imagingStudies.map((study) => (
            <article
              key={study.id}
              className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 shadow-soft space-y-2.5 ${
                study.status === 'pending'
                  ? 'border-amber-300/90 dark:border-amber-800/80'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    dir="ltr"
                    className="ltr-field text-sm sm:text-base font-extrabold text-slate-900 dark:text-white"
                  >
                    {study.studyType}
                  </span>
                  {study.contrast && (
                    <span
                      dir="ltr"
                      className={`ltr-field px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        study.contrast === 'With Contrast'
                          ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                          : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
                      }`}
                    >
                      {study.contrast}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                      study.status === 'pending'
                        ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    {study.status === 'pending' ? (
                      <>
                        <Clock className="w-3 h-3" />
                        قيد الانتظار (Pending)
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        تم (Done)
                      </>
                    )}
                  </span>
                  <span className="ltr-num px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {study.date}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(study)}
                    title="تعديل الأشعة"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === study.id}
                    onClick={() => handleDelete(study.id)}
                    title="حذف الأشعة"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {study.findings && (
                <div className="rounded-xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {study.findings}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                <span>بواسطة: {study.updatedBy}</span>
                {study.updatedByName && study.updatedAt && (
                  <span>
                    آخر تعديل: {study.updatedByName} — {formatTimestampCairo(study.updatedAt)}
                  </span>
                )}
              </div>
            </article>
          ))}

          {/* Legacy Radiology / Ultrasound Notes preserved for backwards compatibility */}
          {hasLegacyNotes && (
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                تقارير أشعة سابقة (Legacy Records)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {patient.ultrasoundNotes.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-brand-700 dark:text-brand-400">
                      Ultrasound Notes
                    </div>
                    {[...patient.ultrasoundNotes].reverse().map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                      >
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span className="ltr-num font-bold">{n.date}</span>
                          <span>{n.author}</span>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {n.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {patient.otherRadiologyNotes.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-brand-700 dark:text-brand-400">
                      Other Radiology Notes
                    </div>
                    {[...patient.otherRadiologyNotes].reverse().map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                      >
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span className="ltr-num font-bold">{n.date}</span>
                          <span>{n.author}</span>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {n.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Imaging Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudy ? 'تعديل الفحص الإشعاعي (Edit Imaging)' : 'إضافة أشعة جديدة (Add Imaging)'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Study Type */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              نوع الأشعة (Study Type) *
            </label>
            <select
              value={selectedStudy}
              onChange={(e) => setSelectedStudy(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {IMAGING_STUDY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
              <option value={CUSTOM_IMAGING_VALUE}>أشعة أخرى (اكتب الاسم)</option>
            </select>
          </div>

          {selectedStudy === CUSTOM_IMAGING_VALUE && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم الأشعة المخصص *
              </label>
              <input
                type="text"
                required
                value={customStudy}
                onChange={(e) => setCustomStudy(e.target.value)}
                placeholder="مثال: CT Pulmonary Angiography / Thyroid U/S"
                className="w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          )}

          {/* Auto-shown Contrast Selector for CT / MRI */}
          {showContrastSelector && (
            <div className="rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 p-3 space-y-2">
              <label className="block text-xs font-bold text-sky-900 dark:text-sky-200">
                الصبغة (Contrast)
              </label>
              <div className="grid grid-cols-2 gap-2" dir="ltr">
                {IMAGING_CONTRAST_OPTIONS.map((opt) => {
                  const active = contrast === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setContrast(opt)}
                      className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition ${
                        active
                          ? opt === 'With Contrast'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-sky-700 text-white border-sky-700'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date + Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                التاريخ (Date) *
              </label>
              <input
                type="date"
                dir="ltr"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الحالة (Status)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'pending', label: 'Pending (مطلوبة)' },
                    { id: 'done', label: 'Done (تم)' }
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatus(st.id)}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                      status === st.id
                        ? st.id === 'pending'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Findings / Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              التقرير / أهم الملاحظات (Findings / Remarks)
            </label>
            <textarea
              rows={4}
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              placeholder={
                isUsSelected
                  ? 'Rt/Lt kidney size, Echogenicity, CMD, Backpressure, Ascites'
                  : 'أهم نتائج التقرير والملاحظات الإكلينيكية...'
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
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
              {saving ? 'جاري الحفظ...' : editingStudy ? 'حفظ التعديلات' : 'حفظ الأشعة'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
