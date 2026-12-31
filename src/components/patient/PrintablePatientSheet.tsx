import React from 'react';
import { DrugRecord, HdSession, LabRecord, Patient, ProgressNote } from '../../types';
import { ADMISSION_TYPE_META, ORIGIN_META } from '../../utils/constants';
import { formatDateArabic, getCairoDateTimeLocal } from '../../utils/cairoTime';
import { formatVitalDisplay, formatVitalWithUnit } from '../../utils/vitals';
import {
  formatHdAnticoagulation,
  formatHdDurationAndUf,
  formatHdVascularAccess
} from '../../utils/hdFormat';
import { KidneyEmblem } from '../KidneyEmblem';

interface Props {
  patient: Patient;
  progressNotes: ProgressNote[];
  drugs: DrugRecord[];
  labs: LabRecord[];
  hdSessions: HdSession[];
}

/**
 * Native printable patient sheet mirroring all 4 sections of the department paper form.
 * Visible exclusively in @media print via .print-only class.
 */
export const PrintablePatientSheet: React.FC<Props> = ({
  patient,
  progressNotes,
  drugs,
  labs,
  hdSessions
}) => {
  const panelLabs = labs.filter((l) => l.recordType === 'panel');
  const urinalysisLabs = labs.filter((l) => l.recordType === 'urinalysis');
  const cultureLabs = labs.filter((l) => l.recordType === 'culture');
  const activeDrugs = drugs.filter((d) => d.status === 'active');
  const historyDrugs = drugs.filter((d) => d.status === 'adjusted' || d.status === 'stopped');

  return (
    <div className="print-only text-slate-900 bg-white text-[12px] leading-relaxed" dir="rtl">
      {/* Official Header */}
      <div className="flex items-center justify-between border-b-2 border-teal-800 pb-3 mb-4">
        <div className="flex items-center gap-3">
          <KidneyEmblem className="w-14 h-14" />
          <div>
            <h1 className="text-lg font-extrabold text-teal-900">
              قسم الكلى - مستشفى المحلة العام
            </h1>
            <p className="text-xs text-slate-600 font-semibold">
              ملف المتابعة الإكلينيكية الكامل (Nephrology Department Clinical Sheet)
            </p>
          </div>
        </div>
        <div className="text-left text-[11px] text-slate-600">
          <div>
            تاريخ الطباعة:{' '}
            <span className="ltr-num font-bold">{getCairoDateTimeLocal().replace('T', ' ')}</span>
          </div>
          <div>
            الحالة:{' '}
            {patient.status === 'archived'
              ? `مؤرشف (${patient.archiveOutcome ?? ''})`
              : 'نشط بالقسم'}
          </div>
        </div>
      </div>

      {/* SECTION 1: Demographics & Initial Assessment */}
      <section className="mb-5 print-break-avoid">
        <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
          1. البيانات الأساسية والتقييم المبدئي (Demographics &amp; Initial Assessment)
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-2">
          <tbody>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 w-1/6">
                الاسم
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold w-2/6">
                {patient.name}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 w-1/6">
                العمر / النوع
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-2/6">
                {patient.age !== null ? `${patient.age} سنة` : '—'} /{' '}
                {patient.sex === 'female' ? 'أنثى' : 'ذكر'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50">
                القسم / العناية
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                <span className="font-bold">{patient.ward}</span>
                {patient.bedOrRoom && (
                  <span className="text-slate-700"> — {patient.bedOrRoom}</span>
                )}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50">
                نوع الحجز
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {ADMISSION_TYPE_META[patient.admissionType].label}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50">
                تاريخ الدخول
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {formatDateArabic(patient.admissionDate)} ({ORIGIN_META[patient.origin].label})
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50">
                نوع المتابعة
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {patient.followUpType || '—'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50">
                التشخيص المبدئي
              </td>
              <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 font-bold">
                {patient.provisionalDiagnosis || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="border border-slate-300 p-2">
            <div className="font-bold text-slate-700 mb-0.5">Complaint &amp; HPI:</div>
            <div className="whitespace-pre-wrap">{patient.complaintHpi || '—'}</div>
          </div>
          <div className="border border-slate-300 p-2">
            <div className="font-bold text-slate-700 mb-0.5">Past Medical History (PMH):</div>
            <div className="whitespace-pre-wrap">{patient.pmh || '—'}</div>
          </div>
        </div>

        <div className="border border-slate-300 p-2 mb-2 ltr-field text-[11px]">
          <strong>Initial Vitals:</strong> BP: {formatVitalDisplay('bp', patient.initialVitals.bp)}{' '}
          | HR: {formatVitalDisplay('hr', patient.initialVitals.hr)} | SpO2:{' '}
          {formatVitalDisplay('o2Sat', patient.initialVitals.o2Sat)} | Temp:{' '}
          {formatVitalDisplay('temp', patient.initialVitals.temp)} | RR:{' '}
          {formatVitalDisplay('rr', patient.initialVitals.rr)}
          {patient.initialVitals.rbs
            ? ` | RBS: ${formatVitalDisplay('rbs', patient.initialVitals.rbs)}`
            : ''}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="border border-slate-300 p-2">
            <div className="font-bold text-slate-700 mb-0.5">General Exam:</div>
            <div className="whitespace-pre-wrap">{patient.generalExam || '—'}</div>
          </div>
          <div className="border border-slate-300 p-2">
            <div className="font-bold text-slate-700 mb-0.5">Local Exam:</div>
            <div className="whitespace-pre-wrap">{patient.localExam || '—'}</div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Daily Progress Notes */}
      <section className="mb-5">
        <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
          2. المتابعة اليومية (Daily Progress Notes)
        </h2>
        {progressNotes.length === 0 ? (
          <p className="text-slate-500 border border-slate-300 p-2">لا توجد متابعات مسجلة.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1 text-right w-28">
                  التاريخ / الطبيب
                </th>
                <th className="border border-slate-300 px-2 py-1 text-right">التقييم والحالة</th>
                <th className="border border-slate-300 px-2 py-1 text-right">الخطة والتعديلات</th>
              </tr>
            </thead>
            <tbody>
              {progressNotes.map((n) => {
                const vitalsParts = n.vitals
                  ? [
                      n.vitals.bp && `BP ${formatVitalWithUnit('bp', n.vitals.bp)}`,
                      n.vitals.hr && `HR ${formatVitalWithUnit('hr', n.vitals.hr)}`,
                      n.vitals.o2Sat && `SpO2 ${formatVitalWithUnit('o2Sat', n.vitals.o2Sat)}`,
                      n.vitals.temp && `Temp ${formatVitalWithUnit('temp', n.vitals.temp)}`,
                      n.vitals.rr && `RR ${formatVitalWithUnit('rr', n.vitals.rr)}`,
                      n.vitals.rbs && `RBS ${formatVitalWithUnit('rbs', n.vitals.rbs)}`,
                      n.vitals.uopMl && `UOP/24h ${formatVitalWithUnit('uopMl', n.vitals.uopMl)}`,
                      n.vitals.intakeMl &&
                        `Intake ${formatVitalWithUnit('intakeMl', n.vitals.intakeMl)}`
                    ].filter(Boolean)
                  : [];

                return (
                  <tr key={n.id} className="print-break-avoid">
                    <td className="border border-slate-300 px-2 py-1.5 align-top">
                      <div className="ltr-num font-bold">{n.dateTime.replace('T', ' ')}</div>
                      <div className="text-[10px] text-slate-600">{n.updatedBy}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 align-top">
                      {vitalsParts.length > 0 && (
                        <div className="ltr-field text-[10px] font-bold text-slate-800 mb-1">
                          {vitalsParts.join(' | ')}
                        </div>
                      )}
                      <div className="ltr-field text-[10px] font-semibold text-teal-900 mb-1">
                        {[
                          n.volumeStatus && `Vol: ${n.volumeStatus}`,
                          n.urineOutput && `UOP: ${n.urineOutput}`,
                          n.vascularAccess &&
                            n.vascularAccess !== 'None' &&
                            `Access: ${n.vascularAccess}`,
                          ...n.quickFlags
                        ]
                          .filter(Boolean)
                          .join(' | ')}
                      </div>
                      <div className="whitespace-pre-wrap">{n.assessment || '—'}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 align-top whitespace-pre-wrap">
                      {n.plan || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* SECTION 3: Drug Sheet */}
      <section className="mb-5 print-break-avoid">
        <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
          3. شيت الأدوية (Drug Sheet — Active / Adjusted / D/C)
        </h2>
        {drugs.length === 0 ? (
          <p className="text-slate-500 border border-slate-300 p-2">لا توجد أدوية مسجلة.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300" dir="ltr">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2 py-1">Status</th>
                <th className="border border-slate-300 px-2 py-1">Drug Name</th>
                <th className="border border-slate-300 px-2 py-1">Dose</th>
                <th className="border border-slate-300 px-2 py-1">Route / Freq</th>
                <th className="border border-slate-300 px-2 py-1">Dates</th>
                <th className="border border-slate-300 px-2 py-1">Notes</th>
              </tr>
            </thead>
            <tbody>
              {[...activeDrugs, ...historyDrugs].map((d) => {
                const statusLabel =
                  d.status === 'active'
                    ? 'ACTIVE'
                    : d.status === 'adjusted'
                    ? 'ADJUSTED'
                    : 'D/C';
                const endDate = d.adjustedAt || d.stoppedAt;
                return (
                  <tr
                    key={d.id}
                    className={d.status !== 'active' ? 'text-slate-500 bg-slate-50/60' : ''}
                  >
                    <td className="border border-slate-300 px-2 py-1 font-bold">{statusLabel}</td>
                    <td
                      className={`border border-slate-300 px-2 py-1 font-bold ${
                        d.status === 'stopped' ? 'line-through' : ''
                      }`}
                    >
                      {d.name}
                    </td>
                    <td className="border border-slate-300 px-2 py-1">{d.dose || '—'}</td>
                    <td className="border border-slate-300 px-2 py-1">
                      {d.route} {d.frequency}
                    </td>
                    <td className="border border-slate-300 px-2 py-1">
                      {d.startedAt}
                      {endDate ? ` → ${endDate}` : ''}
                    </td>
                    <td className="border border-slate-300 px-2 py-1" dir="rtl">
                      {d.adjustmentNote ? `${d.adjustmentNote}${d.notes ? ` • ${d.notes}` : ''}` : d.notes || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* SECTION 4: Labs, Cultures, Radiology & Hemodialysis */}
      <section className="mb-4">
        <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
          4. المعامل والمزارع والأشعات وجلسات الغسيل (Labs, Radiology &amp; HD)
        </h2>

        {panelLabs.length > 0 && (
          <div className="mb-3 overflow-x-auto" dir="ltr">
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="border border-slate-300 px-1.5 py-1">Date</th>
                  <th className="border border-slate-300 px-1.5 py-1">Cr</th>
                  <th className="border border-slate-300 px-1.5 py-1">Urea</th>
                  <th className="border border-slate-300 px-1.5 py-1">RBS</th>
                  <th className="border border-slate-300 px-1.5 py-1">Na</th>
                  <th className="border border-slate-300 px-1.5 py-1">K</th>
                  <th className="border border-slate-300 px-1.5 py-1">Ca</th>
                  <th className="border border-slate-300 px-1.5 py-1">PO4</th>
                  <th className="border border-slate-300 px-1.5 py-1">PTH</th>
                  <th className="border border-slate-300 px-1.5 py-1">Hb</th>
                  <th className="border border-slate-300 px-1.5 py-1">TLC</th>
                  <th className="border border-slate-300 px-1.5 py-1">PLT</th>
                  <th className="border border-slate-300 px-1.5 py-1">pH</th>
                  <th className="border border-slate-300 px-1.5 py-1">HCO3</th>
                  <th className="border border-slate-300 px-1.5 py-1">pCO2</th>
                  <th className="border border-slate-300 px-1.5 py-1">Others</th>
                </tr>
              </thead>
              <tbody>
                {panelLabs.map((l) => (
                  <tr key={l.id}>
                    <td className="border border-slate-300 px-1.5 py-1 font-bold">{l.date}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.cr || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.urea || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.rbs || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.na || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.k || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.ca || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.po4 || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.pth || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.hb || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.tlc || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.plt || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.ph || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.hco3 || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.pco2 || '—'}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{l.others || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(urinalysisLabs.length > 0 || cultureLabs.length > 0) && (
          <div className="grid grid-cols-2 gap-2 mb-3 print-break-avoid">
            <div className="border border-slate-300 p-2">
              <div className="font-bold mb-1">Urinalysis:</div>
              {urinalysisLabs.length === 0 ? (
                <span>—</span>
              ) : (
                urinalysisLabs.map((u) => (
                  <div key={u.id} className="mb-1 text-[11px]">
                    <strong className="ltr-num">{u.date}:</strong> Prot: {u.urineProtein || '—'},
                    RBC: {u.urineRbc || '—'}, Pus: {u.urinePus || '—'}, Casts:{' '}
                    {u.urineCasts || '—'} {u.urineSummary}
                  </div>
                ))
              )}
            </div>
            <div className="border border-slate-300 p-2">
              <div className="font-bold mb-1">Cultures:</div>
              {cultureLabs.length === 0 ? (
                <span>—</span>
              ) : (
                cultureLabs.map((c) => (
                  <div key={c.id} className="mb-1 text-[11px]">
                    <strong>{c.cultureSpecimen}</strong> ({c.date}): {c.cultureOrganism || '—'} —{' '}
                    {c.cultureSensitivity || ''}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Radiology & Consultations */}
        <div className="grid grid-cols-3 gap-2 mb-3 print-break-avoid">
          <div className="border border-slate-300 p-2">
            <div className="font-bold mb-1">Ultrasound:</div>
            {patient.ultrasoundNotes.length === 0
              ? '—'
              : patient.ultrasoundNotes.map((n) => (
                  <div key={n.id} className="mb-1 text-[11px]">
                    <strong className="ltr-num">{n.date}:</strong> {n.text}
                  </div>
                ))}
          </div>
          <div className="border border-slate-300 p-2">
            <div className="font-bold mb-1">Other Radiology:</div>
            {patient.otherRadiologyNotes.length === 0
              ? '—'
              : patient.otherRadiologyNotes.map((n) => (
                  <div key={n.id} className="mb-1 text-[11px]">
                    <strong className="ltr-num">{n.date}:</strong> {n.text}
                  </div>
                ))}
          </div>
          <div className="border border-slate-300 p-2">
            <div className="font-bold mb-1">Consultations:</div>
            {patient.consultationsNotes.length === 0
              ? '—'
              : patient.consultationsNotes.map((n) => (
                  <div key={n.id} className="mb-1 text-[11px]">
                    <strong className="ltr-num">{n.date}:</strong> {n.text}
                  </div>
                ))}
          </div>
        </div>

        {/* HD Sessions */}
        {hdSessions.length > 0 && (
          <div className="print-break-avoid">
            <div className="font-bold mb-1">Hemodialysis Sessions:</div>
            <table className="w-full border-collapse border border-slate-300 text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1 text-right">Date</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">
                    Duration / Iso-UF &amp; UF
                  </th>
                  <th className="border border-slate-300 px-2 py-1 text-right">
                    Access / Anticoagulation
                  </th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Remarks</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Doctor</th>
                </tr>
              </thead>
              <tbody>
                {hdSessions.map((s) => {
                  const formatted = formatHdDurationAndUf(s);
                  const access = formatHdVascularAccess(s);
                  const anticoag = formatHdAnticoagulation(s);
                  return (
                    <tr key={s.id}>
                      <td className="border border-slate-300 px-2 py-1 ltr-num">{s.date}</td>
                      <td className="border border-slate-300 px-2 py-1 ltr-field">
                        <div className="font-bold">{formatted.durationSummary}</div>
                        <div className="text-[10px] text-slate-600">
                          Total UF: {formatted.ufSummary}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2 py-1 ltr-field">
                        <div>{access || '—'}</div>
                        {s.accessInsertionDate && (
                          <div className="text-[10px] text-slate-600">
                            Inserted: {s.accessInsertionDate}
                          </div>
                        )}
                        {anticoag && (
                          <div className="text-[10px] font-semibold text-slate-700">{anticoag}</div>
                        )}
                        {s.accessNotes && (
                          <div className="text-[10px] text-slate-600" dir="rtl">
                            {s.accessNotes}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1">{s.remarks || '—'}</td>
                      <td className="border border-slate-300 px-2 py-1">{s.updatedBy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
