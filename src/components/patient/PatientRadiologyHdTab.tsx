import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  FileText,
  Pencil,
  Plus,
  Scan,
  Stethoscope,
  Trash2
} from 'lucide-react';
import {
  HdAccessSide,
  HdAccessType,
  HdAnticoagulation,
  HdSession,
  Patient
} from '../../types';
import {
  HD_ACCESS_SIDES,
  HD_ACCESS_TYPES,
  HD_ANTICOAGULATION_OPTIONS
} from '../../utils/constants';
import { formatTimestampCairo, getCairoDateString } from '../../utils/cairoTime';
import { normalizeNumericInput, parseNumericValue } from '../../utils/numeric';
import {
  formatHdAnticoagulation,
  formatHdDurationAndUf,
  formatHdVascularAccess
} from '../../utils/hdFormat';
import {
  addHdSession,
  appendPatientTab5Note,
  deleteSubcollectionDoc,
  updateHdSession
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';
import { UnitInput } from '../UnitInput';

interface Props {
  patient: Patient;
  hdSessions: HdSession[];
}

export const PatientRadiologyHdTab: React.FC<Props> = ({ patient, hdSessions }) => {
  const { profile } = useAuth();

  // Note forms (append-safe so two doctors never overwrite each other)
  const [usDate, setUsDate] = useState(() => getCairoDateString());
  const [usText, setUsText] = useState('');
  const [radDate, setRadDate] = useState(() => getCairoDateString());
  const [radText, setRadText] = useState('');
  const [consDate, setConsDate] = useState(() => getCairoDateString());
  const [consText, setConsText] = useState('');
  const [savingNoteType, setSavingNoteType] = useState<string | null>(null);

  // Enhanced Add / Edit HD Session Modal state
  const [hdModalOpen, setHdModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<HdSession | null>(null);
  const [hdDate, setHdDate] = useState(() => getCairoDateString());
  const [totalDuration, setTotalDuration] = useState('');
  const [totalUf, setTotalUf] = useState('');
  const [isoUfIncluded, setIsoUfIncluded] = useState(false);
  const [isoUfDuration, setIsoUfDuration] = useState('');
  const [isoUfVolume, setIsoUfVolume] = useState('');
  const [accessType, setAccessType] = useState<HdAccessType | ''>('');
  const [accessSide, setAccessSide] = useState<HdAccessSide | ''>('');
  const [accessInsertionDate, setAccessInsertionDate] = useState('');
  const [accessNotes, setAccessNotes] = useState('');
  const [anticoagulation, setAnticoagulation] = useState<HdAnticoagulation | ''>('');
  const [anticoagulationNote, setAnticoagulationNote] = useState('');
  const [hdRemarks, setHdRemarks] = useState('');
  const [savingHd, setSavingHd] = useState(false);
  const [deletingHdId, setDeletingHdId] = useState<string | null>(null);
  const [hdError, setHdError] = useState<string | null>(null);

  // Most recently recorded vascular access on this patient for automatic pre-fill
  const lastRecordedAccess = useMemo(() => {
    const found = hdSessions.find((s) => Boolean(s.vascularAccessType));
    if (!found || !found.vascularAccessType) return null;
    return {
      type: found.vascularAccessType,
      side: (found.vascularAccessSide || '') as HdAccessSide | '',
      insertionDate: found.accessInsertionDate || ''
    };
  }, [hdSessions]);

  const openAddHdModal = () => {
    setEditingSession(null);
    setHdDate(getCairoDateString());
    setTotalDuration('');
    setTotalUf('');
    setIsoUfIncluded(false);
    setIsoUfDuration('');
    setIsoUfVolume('');
    // Auto-prefill patient's most recently recorded vascular access
    setAccessType(lastRecordedAccess?.type ?? '');
    setAccessSide(lastRecordedAccess?.side ?? '');
    setAccessInsertionDate(lastRecordedAccess?.insertionDate ?? '');
    setAccessNotes('');
    setAnticoagulation('');
    setAnticoagulationNote('');
    setHdRemarks('');
    setHdError(null);
    setHdModalOpen(true);
  };

  const openEditHdModal = (s: HdSession) => {
    setEditingSession(s);
    setHdDate(s.date || getCairoDateString());

    const legacyDurParsed = parseNumericValue(s.duration);
    const legacyUfParsed = parseNumericValue(s.uf);

    setTotalDuration(
      s.totalDurationHrs !== null && s.totalDurationHrs !== undefined
        ? String(s.totalDurationHrs)
        : legacyDurParsed !== null
        ? String(legacyDurParsed)
        : ''
    );
    setTotalUf(
      s.totalUfLiters !== null && s.totalUfLiters !== undefined
        ? String(s.totalUfLiters)
        : legacyUfParsed !== null
        ? String(legacyUfParsed)
        : ''
    );
    setIsoUfIncluded(Boolean(s.isoUfIncluded));
    setIsoUfDuration(
      s.isoUfDurationHrs !== null && s.isoUfDurationHrs !== undefined
        ? String(s.isoUfDurationHrs)
        : ''
    );
    setIsoUfVolume(
      s.isoUfLiters !== null && s.isoUfLiters !== undefined ? String(s.isoUfLiters) : ''
    );
    setAccessType(s.vascularAccessType ?? '');
    setAccessSide(s.vascularAccessSide ?? '');
    setAccessInsertionDate(s.accessInsertionDate ?? '');
    setAccessNotes(s.accessNotes ?? '');
    setAnticoagulation(s.anticoagulation ?? '');
    setAnticoagulationNote(s.anticoagulationNote ?? '');
    setHdRemarks(s.remarks ?? '');
    setHdError(null);
    setHdModalOpen(true);
  };

  // Live Iso-UF & Regular HD calculation + validation
  const breakdownPreview = useMemo(() => {
    const tDur = parseNumericValue(totalDuration);
    const tUf = parseNumericValue(totalUf);
    const iDur = isoUfIncluded ? parseNumericValue(isoUfDuration) : null;
    const iUf = isoUfIncluded ? parseNumericValue(isoUfVolume) : null;

    let validationError: string | null = null;
    if (isoUfIncluded) {
      if (tDur !== null && iDur !== null && iDur > tDur) {
        validationError = 'مدة Iso-UF لا يمكن أن تتجاوز إجمالي مدة الجلسة (Total Duration).';
      } else if (tUf !== null && iUf !== null && iUf > tUf) {
        validationError = 'كمية سحب Iso-UF لا يمكن أن تتجاوز إجمالي السحب (Total UF).';
      }
    }

    const regDur =
      isoUfIncluded && tDur !== null && iDur !== null && iDur <= tDur
        ? Math.round((tDur - iDur) * 100) / 100
        : null;
    const regUf =
      isoUfIncluded && tUf !== null && iUf !== null && iUf <= tUf
        ? Math.round((tUf - iUf) * 100) / 100
        : null;

    const isPureIsoUf =
      isoUfIncluded && tDur !== null && iDur !== null && iDur > 0 && Math.abs(tDur - iDur) < 0.001;

    return { tDur, tUf, iDur, iUf, regDur, regUf, isPureIsoUf, validationError };
  }, [totalDuration, totalUf, isoUfIncluded, isoUfDuration, isoUfVolume]);

  const handleSaveHd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || savingHd) return;

    const { tDur, tUf, iDur, iUf, validationError } = breakdownPreview;
    if (validationError) {
      setHdError(validationError);
      return;
    }

    if (tDur !== null && tDur <= 0) {
      setHdError('يرجى إدخال مدة جلسة صحيحة أكبر من صفر.');
      return;
    }
    if (tUf !== null && tUf < 0) {
      setHdError('كمية السحب يجب أن تكون صفراً أو أكبر.');
      return;
    }
    if (isoUfIncluded) {
      if (iDur === null || iDur <= 0) {
        setHdError('يرجى إدخال مدة Iso-UF عند تفعيل خيار Iso-UF.');
        return;
      }
      if (tDur === null) {
        setHdError('يرجى إدخال إجمالي مدة الجلسة (Total Duration).');
        return;
      }
      if (iDur > tDur) {
        setHdError('مدة Iso-UF لا يمكن أن تتجاوز إجمالي مدة الجلسة.');
        return;
      }
      if (iUf !== null && tUf !== null && iUf > tUf) {
        setHdError('كمية سحب Iso-UF لا يمكن أن تتجاوز إجمالي السحب.');
        return;
      }
    }

    if (tDur === null && tUf === null && !hdRemarks.trim() && !accessType) {
      setHdError('يرجى إدخال مدة الجلسة أو كمية السحب أو تفاصيل الجلسة.');
      return;
    }

    setHdError(null);
    setSavingHd(true);
    try {
      const legacyDurationStr = tDur !== null ? `${tDur} hrs` : '';
      const legacyUfStr = tUf !== null ? `${tUf} L` : '';

      const payload = {
        date: hdDate || getCairoDateString(),
        duration: legacyDurationStr,
        uf: legacyUfStr,
        remarks: hdRemarks.trim(),
        totalDurationHrs: tDur,
        totalUfLiters: tUf,
        isoUfIncluded,
        isoUfDurationHrs: isoUfIncluded ? iDur : null,
        isoUfLiters: isoUfIncluded ? iUf : null,
        vascularAccessType: accessType,
        vascularAccessSide: accessType ? accessSide : '',
        accessInsertionDate: accessType ? accessInsertionDate : '',
        accessNotes: accessType ? accessNotes.trim() : '',
        anticoagulation,
        anticoagulationNote: anticoagulation ? anticoagulationNote.trim() : ''
      };

      if (editingSession) {
        await updateHdSession(patient.id, editingSession.id, payload, profile.displayName);
      } else {
        await addHdSession(patient.id, payload, profile.displayName);
      }
      setHdModalOpen(false);
    } catch {
      setHdError('تعذر حفظ جلسة الغسيل. حاول مرة أخرى.');
    } finally {
      setSavingHd(false);
    }
  };

  const handleDeleteHd = async (sessionId: string) => {
    if (deletingHdId) return;
    if (!window.confirm('هل أنت متأكد من حذف سجل جلسة الغسيل هذه نهائياً؟')) return;
    setDeletingHdId(sessionId);
    try {
      await deleteSubcollectionDoc(patient.id, 'hdSessions', sessionId);
    } finally {
      setDeletingHdId(null);
    }
  };

  const handleAppendNote = async (
    field: 'ultrasoundNotes' | 'otherRadiologyNotes' | 'consultationsNotes',
    dateVal: string,
    textVal: string,
    clearFn: () => void
  ) => {
    if (!profile || savingNoteType || !textVal.trim()) return;
    setSavingNoteType(field);
    try {
      await appendPatientTab5Note(
        patient.id,
        field,
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          date: dateVal || getCairoDateString(),
          text: textVal.trim(),
          author: profile.displayName,
          createdAtIso: new Date().toISOString()
        },
        profile.displayName
      );
      clearFn();
    } finally {
      setSavingNoteType(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hemodialysis Sessions Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              جلسات الغسيل الكلوي (Hemodialysis Sessions)
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
              {hdSessions.length} جلسة
            </span>
          </div>
          <button
            type="button"
            onClick={openAddHdModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-bold shadow-soft transition"
          >
            <Plus className="w-4 h-4" />
            إضافة جلسة غسيل
          </button>
        </div>

        {hdSessions.length === 0 ? (
          <p className="p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد جلسات غسيل كلوي مسجلة لهذا المريض.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {hdSessions.map((s) => {
              const formatted = formatHdDurationAndUf(s);
              const accessLabel = formatHdVascularAccess(s);
              const anticoagLabel = formatHdAnticoagulation(s);

              return (
                <div key={s.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ltr-num px-2.5 py-0.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 border border-brand-200/80 dark:border-brand-800/80 text-xs font-extrabold text-brand-800 dark:text-brand-300">
                          {s.date}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {s.updatedBy}
                        </span>
                      </div>

                      {/* Structured Clinical Summary Line */}
                      {formatted.compactSummary && (
                        <div
                          dir="ltr"
                          className="ltr-field text-sm font-extrabold text-slate-900 dark:text-white leading-snug pt-0.5"
                        >
                          {formatted.compactSummary}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditHdModal(s)}
                        title="تعديل الجلسة"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingHdId === s.id}
                        onClick={() => handleDeleteHd(s.id)}
                        title="حذف الجلسة"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Structured Chips Row */}
                  {(accessLabel || anticoagLabel || s.accessInsertionDate || s.accessNotes) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {accessLabel && (
                        <span
                          dir="ltr"
                          className="ltr-field px-2.5 py-0.5 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                        >
                          Access: {accessLabel}
                          {s.accessInsertionDate ? ` (Inserted: ${s.accessInsertionDate})` : ''}
                        </span>
                      )}
                      {anticoagLabel && (
                        <span
                          dir="ltr"
                          className="ltr-field px-2.5 py-0.5 rounded-full font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                        >
                          Anticoag: {anticoagLabel}
                        </span>
                      )}
                      {s.accessNotes && (
                        <span className="px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          Access Note: {s.accessNotes}
                        </span>
                      )}
                    </div>
                  )}

                  {s.remarks && (
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      <span className="font-bold text-slate-500">ملاحظات: </span>
                      {s.remarks}
                    </p>
                  )}

                  {s.updatedByName && s.updatedAt && (
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                      آخر تعديل: {s.updatedByName} — {formatTimestampCairo(s.updatedAt)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Ultrasound, Other Radiology & Consultations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ultrasound */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-col gap-3">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
            <Scan className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            ملاحظات السونار (Ultrasound)
          </h3>
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">التاريخ</label>
              <input
                type="date"
                dir="ltr"
                value={usDate}
                onChange={(e) => setUsDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                تقرير السونار
              </label>
              <textarea
                rows={2}
                value={usText}
                onChange={(e) => setUsText(e.target.value)}
                placeholder="RK size, LK size, echogenicity, back pressure, ascites..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={savingNoteType === 'ultrasoundNotes' || !usText.trim()}
              onClick={() =>
                handleAppendNote('ultrasoundNotes', usDate, usText, () => setUsText(''))
              }
              className="w-full py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-bold transition"
            >
              إضافة تقرير سونار
            </button>
          </div>
          <div className="space-y-2 pt-1">
            {patient.ultrasoundNotes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-2">لا توجد تقارير مسجلة.</p>
            ) : (
              [...patient.ultrasoundNotes].reverse().map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="ltr-num font-bold text-brand-700 dark:text-brand-400">
                      {note.date}
                    </span>
                    <span>{note.author}</span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {note.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Other Radiology */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-col gap-3">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-cyanaccent-600 dark:text-cyanaccent-500" />
            أشعات أخرى (CT / Echo / CXR)
          </h3>
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">التاريخ</label>
              <input
                type="date"
                dir="ltr"
                value={radDate}
                onChange={(e) => setRadDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                تقرير الأشعة
              </label>
              <textarea
                rows={2}
                value={radText}
                onChange={(e) => setRadText(e.target.value)}
                placeholder="CXR, CT KUB, Echocardiography (EF%), Doppler..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={savingNoteType === 'otherRadiologyNotes' || !radText.trim()}
              onClick={() =>
                handleAppendNote('otherRadiologyNotes', radDate, radText, () => setRadText(''))
              }
              className="w-full py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-bold transition"
            >
              إضافة تقرير أشعة
            </button>
          </div>
          <div className="space-y-2 pt-1">
            {patient.otherRadiologyNotes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-2">لا توجد أشعات مسجلة.</p>
            ) : (
              [...patient.otherRadiologyNotes].reverse().map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="ltr-num font-bold text-brand-700 dark:text-brand-400">
                      {note.date}
                    </span>
                    <span>{note.author}</span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {note.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Consultations & Recommendations */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-soft flex flex-col gap-3">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
            <Stethoscope className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            الاستشارات والتوصيات (Consultations)
          </h3>
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">التاريخ</label>
              <input
                type="date"
                dir="ltr"
                value={consDate}
                onChange={(e) => setConsDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                توصيات الاستشارة
              </label>
              <textarea
                rows={2}
                value={consText}
                onChange={(e) => setConsText(e.target.value)}
                placeholder="استشارة قلب / أوعية دموية / مسالك بولية وتوصياتهم..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={savingNoteType === 'consultationsNotes' || !consText.trim()}
              onClick={() =>
                handleAppendNote('consultationsNotes', consDate, consText, () => setConsText(''))
              }
              className="w-full py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-bold transition"
            >
              إضافة استشارة / توصية
            </button>
          </div>
          <div className="space-y-2 pt-1">
            {patient.consultationsNotes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-2">لا توجد استشارات مسجلة.</p>
            ) : (
              [...patient.consultationsNotes].reverse().map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="ltr-num font-bold text-brand-700 dark:text-brand-400">
                      {note.date}
                    </span>
                    <span>{note.author}</span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {note.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Add / Edit Enhanced Hemodialysis Session Modal */}
      <Modal
        open={hdModalOpen}
        onClose={() => setHdModalOpen(false)}
        title={editingSession ? 'تعديل جلسة الغسيل الكلوي' : 'تسجيل جلسة غسيل كلوي جديدة'}
        subtitle="بيانات المدة والسحب (Iso-UF / HD)، الوصلة الوعائية، ومضادات التخثر"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveHd} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تاريخ الجلسة (Date)
              </label>
              <input
                type="date"
                dir="ltr"
                value={hdDate}
                onChange={(e) => setHdDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-bold"
              />
            </div>
            <UnitInput
              label="Total Duration"
              unit="hrs"
              placeholder="e.g. 3.5"
              inputMode="decimal"
              value={totalDuration}
              onChange={(val) => setTotalDuration(normalizeNumericInput(val))}
            />
            <UnitInput
              label="Total UF"
              unit="L"
              placeholder="e.g. 2.0"
              inputMode="decimal"
              value={totalUf}
              onChange={(val) => setTotalUf(normalizeNumericInput(val))}
            />
          </div>

          {/* Smart Iso-UF & HD Breakdown */}
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                <span dir="ltr" className="ltr-field">Iso-UF included?</span> (هل تتضمن الجلسة سحب معزول؟)
              </span>
              <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsoUfIncluded(false)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    !isoUfIncluded
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => setIsoUfIncluded(true)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    isoUfIncluded
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Yes
                </button>
              </div>
            </div>

            {isoUfIncluded && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <UnitInput
                    label="Iso-UF Duration"
                    unit="hrs"
                    placeholder="e.g. 1.0"
                    inputMode="decimal"
                    value={isoUfDuration}
                    onChange={(val) => setIsoUfDuration(normalizeNumericInput(val))}
                  />
                  <UnitInput
                    label="Iso-UF UF"
                    unit="L"
                    placeholder="e.g. 1.0"
                    inputMode="decimal"
                    value={isoUfVolume}
                    onChange={(val) => setIsoUfVolume(normalizeNumericInput(val))}
                  />
                </div>

                {breakdownPreview.validationError ? (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {breakdownPreview.validationError}
                  </div>
                ) : breakdownPreview.isPureIsoUf ? (
                  <div
                    dir="ltr"
                    className="ltr-field rounded-xl bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800 px-3 py-2 text-xs font-extrabold text-brand-800 dark:text-brand-300"
                  >
                    Pure Iso-UF ({breakdownPreview.tDur}h
                    {breakdownPreview.tUf !== null ? ` • ${breakdownPreview.tUf}L` : ''})
                  </div>
                ) : breakdownPreview.regDur !== null ? (
                  <div
                    dir="ltr"
                    className="ltr-field rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 flex flex-wrap gap-x-4 gap-y-1"
                  >
                    <span>Regular HD Duration: {breakdownPreview.regDur} hrs</span>
                    {breakdownPreview.regUf !== null && (
                      <span>Regular HD UF: {breakdownPreview.regUf} L</span>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Vascular Access Section */}
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Vascular Access (الوصلة الوعائية)
              </span>
              {!editingSession && lastRecordedAccess && accessType === lastRecordedAccess.type && (
                <span className="text-[10px] font-bold text-brand-700 dark:text-brand-400">
                  تم التعبئة تلقائياً من آخر جلسة
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 ltr-field">
              {HD_ACCESS_TYPES.map((type) => {
                const active = accessType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      if (active) {
                        setAccessType('');
                        setAccessSide('');
                      } else {
                        setAccessType(type);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                      active
                        ? 'bg-brand-700 text-white border-brand-700 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-400'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            {accessType && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500">Side (الناحية):</span>
                  <div className="flex gap-1.5 ltr-field">
                    {HD_ACCESS_SIDES.map((side) => {
                      const active = accessSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setAccessSide(active ? '' : side)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                            active
                              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-transparent'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {side}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Date of Insertion (تاريخ التركيب — اختياري)
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={accessInsertionDate}
                      onChange={(e) => setAccessInsertionDate(e.target.value)}
                      className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Access Notes (ملاحظات الوصلة — اختياري)
                    </label>
                    <input
                      type="text"
                      value={accessNotes}
                      onChange={(e) => setAccessNotes(e.target.value)}
                      placeholder="Suctioning, Poor flow, Redness..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Anticoagulation Section (Optional, English Labels) */}
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Anticoagulation (اختياري)
            </div>
            <div className="flex flex-wrap gap-1.5 ltr-field">
              {HD_ANTICOAGULATION_OPTIONS.map((opt) => {
                const active = anticoagulation === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnticoagulation(active ? '' : opt)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                      active
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {anticoagulation && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Anticoagulation Dose / Note (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={anticoagulationNote}
                  onChange={(e) => setAnticoagulationNote(e.target.value)}
                  placeholder="e.g. 2500 IU bolus + 1000 IU/hr / 40 mg"
                  className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملاحظات الجلسة (Remarks)
            </label>
            <input
              type="text"
              value={hdRemarks}
              onChange={(e) => setHdRemarks(e.target.value)}
              placeholder="Smooth / IDH / Cramps / Post-HD labs drawn..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>

          {hdError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {hdError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHdModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={savingHd || Boolean(breakdownPreview.validationError)}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition"
            >
              {savingHd
                ? 'جاري الحفظ...'
                : editingSession
                ? 'حفظ تعديلات الجلسة'
                : 'تسجيل الجلسة'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
