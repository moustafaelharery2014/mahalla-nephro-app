import React, { useState } from 'react';
import { Activity, FileText, Scan, Stethoscope, Trash2 } from 'lucide-react';
import { HdSession, Patient } from '../../types';
import { getCairoDateString } from '../../utils/cairoTime';
import {
  addHdSession,
  appendPatientTab5Note,
  deleteSubcollectionDocAdmin
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  patient: Patient;
  hdSessions: HdSession[];
}

export const PatientRadiologyHdTab: React.FC<Props> = ({ patient, hdSessions }) => {
  const { profile, isAdmin } = useAuth();

  // Note forms (append-safe so two doctors never overwrite each other)
  const [usDate, setUsDate] = useState(() => getCairoDateString());
  const [usText, setUsText] = useState('');
  const [radDate, setRadDate] = useState(() => getCairoDateString());
  const [radText, setRadText] = useState('');
  const [consDate, setConsDate] = useState(() => getCairoDateString());
  const [consText, setConsText] = useState('');
  const [savingNoteType, setSavingNoteType] = useState<string | null>(null);

  // HD session form
  const [hdDate, setHdDate] = useState(() => getCairoDateString());
  const [hdDuration, setHdDuration] = useState('');
  const [hdUf, setHdUf] = useState('');
  const [hdRemarks, setHdRemarks] = useState('');
  const [savingHd, setSavingHd] = useState(false);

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

  const handleAddHd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || savingHd) return;
    if (!hdDuration.trim() && !hdUf.trim() && !hdRemarks.trim()) return;

    setSavingHd(true);
    try {
      await addHdSession(
        patient.id,
        {
          date: hdDate || getCairoDateString(),
          duration: hdDuration.trim(),
          uf: hdUf.trim(),
          remarks: hdRemarks.trim()
        },
        profile.displayName
      );
      setHdDuration('');
      setHdUf('');
      setHdRemarks('');
    } finally {
      setSavingHd(false);
    }
  };

  const handleDeleteHd = async (sessionId: string) => {
    if (!isAdmin) return;
    if (!window.confirm('حذف سجل جلسة الغسيل هذه نهائياً؟')) return;
    await deleteSubcollectionDocAdmin(patient.id, 'hdSessions', sessionId);
  };

  return (
    <div className="space-y-5">
      {/* Hemodialysis Sessions Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            جلسات الغسيل الكلوي (Hemodialysis Sessions)
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
            {hdSessions.length} جلسة
          </span>
        </div>

        <form onSubmit={handleAddHd} className="p-4 border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">التاريخ (Date)</label>
              <input
                type="date"
                dir="ltr"
                value={hdDate}
                onChange={(e) => setHdDate(e.target.value)}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">المدة (Duration)</label>
              <input
                type="text"
                dir="ltr"
                value={hdDuration}
                onChange={(e) => setHdDuration(e.target.value)}
                placeholder="e.g. 3 hrs / 3.5 hrs"
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">السحب (UF)</label>
              <input
                type="text"
                dir="ltr"
                value={hdUf}
                onChange={(e) => setHdUf(e.target.value)}
                placeholder="e.g. 2.0 L / Zero UF"
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ملاحظات (Remarks)</label>
              <input
                type="text"
                value={hdRemarks}
                onChange={(e) => setHdRemarks(e.target.value)}
                placeholder="Heparin-free / Smooth / IDH..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingHd}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-xs font-bold transition"
            >
              {savingHd ? 'جاري التسجيل...' : 'إضافة جلسة غسيل'}
            </button>
          </div>
        </form>

        {hdSessions.length === 0 ? (
          <p className="p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد جلسات غسيل كلوي مسجلة لهذا المريض.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-bold">التاريخ</th>
                  <th className="py-2.5 px-4 font-bold">المدة (Duration)</th>
                  <th className="py-2.5 px-4 font-bold">السحب (UF)</th>
                  <th className="py-2.5 px-4 font-bold">ملاحظات (Remarks)</th>
                  <th className="py-2.5 px-4 font-bold">الطبيب</th>
                  {isAdmin && <th className="py-2.5 px-2"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {hdSessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 ltr-num font-bold whitespace-nowrap">{s.date}</td>
                    <td className="py-2.5 px-4 ltr-field font-semibold whitespace-nowrap">
                      {s.duration || '—'}
                    </td>
                    <td className="py-2.5 px-4 ltr-field font-semibold whitespace-nowrap">
                      {s.uf || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {s.remarks || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {s.updatedBy}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteHd(s.id)}
                          className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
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
            <input
              type="date"
              dir="ltr"
              value={usDate}
              onChange={(e) => setUsDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
            />
            <textarea
              rows={2}
              value={usText}
              onChange={(e) => setUsText(e.target.value)}
              placeholder="RK size, LK size, echogenicity, back pressure, ascites..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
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
            <input
              type="date"
              dir="ltr"
              value={radDate}
              onChange={(e) => setRadDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
            />
            <textarea
              rows={2}
              value={radText}
              onChange={(e) => setRadText(e.target.value)}
              placeholder="CXR, CT KUB, Echocardiography (EF%), Doppler..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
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
            <input
              type="date"
              dir="ltr"
              value={consDate}
              onChange={(e) => setConsDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold"
            />
            <textarea
              rows={2}
              value={consText}
              onChange={(e) => setConsText(e.target.value)}
              placeholder="استشارة قلب / أوعية دموية / مسالك بولية وتوصياتهم..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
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
    </div>
  );
};
