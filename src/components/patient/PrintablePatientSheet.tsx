import React from 'react';
import {
  CultureRecord,
  DrugRecord,
  HdSession,
  ImagingRecord,
  LabRecord,
  Patient,
  ProgressNote
} from '../../types';
import {
  ADMISSION_TYPE_META,
  ORIGIN_META,
  hasDclAlert,
  orderComplaintTagsWithDclFirst
} from '../../utils/constants';
import { formatDateArabic, getCairoDateTimeLocal } from '../../utils/cairoTime';
import { formatVitalDisplay, formatVitalWithUnit } from '../../utils/vitals';
import {
  formatHdAnticoagulation,
  formatHdDurationAndUf,
  formatHdVascularAccess
} from '../../utils/hdFormat';
import {
  collectPatientCustomLabNames,
  getLabCellValue,
  getOrderedLabColumns
} from '../../utils/labs';
import { KidneyEmblem } from '../KidneyEmblem';

interface Props {
  patient: Patient;
  progressNotes: ProgressNote[];
  drugs: DrugRecord[];
  labs: LabRecord[];
  cultures: CultureRecord[];
  imagingStudies: ImagingRecord[];
  hdSessions: HdSession[];
}

/**
 * Native printable patient sheet covering Demographics & Transfers, Progress Notes,
 * Drug Sheet, Dynamic Ordered Labs, Cultures, Imaging, and Hemodialysis Sessions.
 * Visible exclusively in @media print via .print-only class.
 */
export const PrintablePatientSheet: React.FC<Props> = ({
  patient,
  progressNotes,
  drugs,
  labs,
  cultures,
  imagingStudies,
  hdSessions
}) => {
  const panelLabs = labs.filter((l) => l.recordType === 'panel');
  const urinalysisLabs = labs.filter((l) => l.recordType === 'urinalysis');
  const legacyCultureLabs = labs.filter((l) => l.recordType === 'culture');
  const activeDrugs = drugs.filter((d) => d.status === 'active');
  const historyDrugs = drugs.filter((d) => d.status === 'adjusted' || d.status === 'stopped');

  const customLabNames = collectPatientCustomLabNames(panelLabs);
  const orderedLabCols = getOrderedLabColumns(patient.labColumnOrder, customLabNames);
  const hasAnyLegacyOthers = panelLabs.some((l) => Boolean(l.others?.trim()));

  const isDcl = hasDclAlert(patient.complaintTags, patient.complaintHpi);
  const orderedComplaints = (() => {
    const base = orderComplaintTagsWithDclFirst(patient.complaintTags);
    if (isDcl && !base.some((t) => t.toUpperCase() === 'DCL')) {
      return ['DCL', ...base];
    }
    return base;
  })();
  const pmhTagsList = patient.pmhTags ?? [];
  const hasInitialImaging = Boolean(
    patient.initialImagingType?.trim() || patient.initialImagingFindings?.trim()
  );

  const transfers = patient.transferHistory
    ? [...patient.transferHistory].sort((a, b) => {
        const cmp = (a.date || '').localeCompare(b.date || '');
        if (cmp !== 0) return cmp;
        return (a.createdAtIso || '').localeCompare(b.createdAtIso || '');
      })
    : [];

  const cultureStatusLabel = (status: CultureRecord['status']) => {
    if (status === 'positive') return 'Positive';
    if (status === 'no_growth') return 'No Growth';
    return 'Pending';
  };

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

      {/* Prominent Red DCL Priority Alert Banner at Top of Sheet */}
      {isDcl && (
        <div className="mb-3 px-3 py-2 border-2 border-red-600 bg-red-50 text-red-900 rounded font-extrabold flex items-center justify-between">
          <span>⚠ تنبيه إكلينيكي عاجل: اضطراب بدرجة الوعي (Disturbed Conscious Level)</span>
          <span dir="ltr" className="ltr-field px-2 py-0.5 bg-red-600 text-white rounded text-xs">
            DCL PRIORITY
          </span>
        </div>
      )}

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
                {isDcl && (
                  <span
                    dir="ltr"
                    className="ltr-field mr-2 inline-block px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-extrabold rounded"
                  >
                    DCL
                  </span>
                )}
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
          <div className="border border-slate-300 p-2 space-y-1">
            <div className="font-bold text-slate-700">Complaint &amp; HPI:</div>
            {orderedComplaints.length > 0 && (
              <div dir="ltr" className="ltr-field flex flex-wrap gap-1">
                {orderedComplaints.map((tag) => (
                  <span
                    key={tag}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                      tag.toUpperCase() === 'DCL'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className="whitespace-pre-wrap">
              {patient.complaintHpi || (orderedComplaints.length === 0 ? '—' : '')}
            </div>
          </div>
          <div className="border border-slate-300 p-2 space-y-1">
            <div className="font-bold text-slate-700">Past Medical History (PMH):</div>
            {pmhTagsList.length > 0 && (
              <div dir="ltr" className="ltr-field flex flex-wrap gap-1">
                {pmhTagsList.map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className="whitespace-pre-wrap">
              {patient.pmh || (pmhTagsList.length === 0 ? '—' : '')}
            </div>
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

        {/* Initial Imaging / ER POCUS summary inside Section 1 */}
        {hasInitialImaging && (
          <div className="mt-2 border border-teal-300 bg-teal-50/40 p-2">
            <div className="font-bold text-teal-900 mb-0.5">
              الأشعة الأولية / POCUS الاستقبال (Initial Imaging):{' '}
              <span dir="ltr" className="ltr-field">
                {patient.initialImagingType || 'Initial Imaging'}
                {patient.initialImagingContrast ? ` (${patient.initialImagingContrast})` : ''}
              </span>
            </div>
            {patient.initialImagingFindings && (
              <div className="whitespace-pre-wrap text-[11px]">
                {patient.initialImagingFindings}
              </div>
            )}
          </div>
        )}

        {/* Ward Transfer History */}
        {transfers.length > 0 && (
          <div className="mt-2 border border-slate-300 p-2">
            <div className="font-bold text-slate-800 mb-1">
              سجل التنقلات (Transfer History):
            </div>
            <ul className="space-y-1 text-[11px]">
              {transfers.map((tr) => (
                <li key={tr.id}>
                  <strong className="ltr-num">{tr.date}:</strong> {tr.fromWard}
                  {tr.fromBed ? ` (${tr.fromBed})` : ''} ← {tr.toWard}
                  {tr.toBed ? ` (${tr.toBed})` : ''}
                  {tr.reason ? ` — ${tr.reason}` : ''}{' '}
                  <span className="text-slate-500">({tr.transferredByName})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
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
                      {d.adjustmentNote
                        ? `${d.adjustmentNote}${d.notes ? ` • ${d.notes}` : ''}`
                        : d.notes || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* SECTION 4: Labs (Ordered Per Patient + Custom Columns) & Urinalysis */}
      <section className="mb-5">
        <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
          4. التحاليل المعملية وتحليل البول (Labs &amp; Urinalysis)
        </h2>

        {panelLabs.length > 0 ? (
          <div className="mb-3 overflow-x-auto" dir="ltr">
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="border border-slate-300 px-1.5 py-1">Date</th>
                  {orderedLabCols.map((col) => (
                    <th key={col.id} className="border border-slate-300 px-1.5 py-1">
                      {col.label}
                    </th>
                  ))}
                  {hasAnyLegacyOthers && (
                    <th className="border border-slate-300 px-1.5 py-1">Others</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {panelLabs.map((l) => (
                  <tr key={l.id}>
                    <td className="border border-slate-300 px-1.5 py-1 font-bold">{l.date}</td>
                    {orderedLabCols.map((col) => (
                      <td key={col.id} className="border border-slate-300 px-1.5 py-1">
                        {getLabCellValue(l, col) || '—'}
                      </td>
                    ))}
                    {hasAnyLegacyOthers && (
                      <td className="border border-slate-300 px-1.5 py-1">{l.others || '—'}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-500 border border-slate-300 p-2 mb-2">لا توجد نتائج معامل.</p>
        )}

        {urinalysisLabs.length > 0 && (
          <div className="border border-slate-300 p-2 print-break-avoid">
            <div className="font-bold mb-1">Urinalysis:</div>
            {urinalysisLabs.map((u) => (
              <div key={u.id} className="mb-1 text-[11px]">
                <strong className="ltr-num">{u.date}:</strong> Prot: {u.urineProtein || '—'}, RBC:{' '}
                {u.urineRbc || '—'}, Pus: {u.urinePus || '—'}, Casts: {u.urineCasts || '—'}{' '}
                {u.urineSummary}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 5: Cultures & Sensitivity */}
      {(cultures.length > 0 || legacyCultureLabs.length > 0) && (
        <section className="mb-5 print-break-avoid">
          <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
            5. المزارع والحساسية (Cultures — C&amp;S)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1 text-right">Date</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Culture</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Status</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Organism</th>
                <th className="border border-slate-300 px-2 py-1 text-right">
                  Sensitive Antibiotics / Notes
                </th>
              </tr>
            </thead>
            <tbody>
              {cultures.map((c) => (
                <tr key={c.id}>
                  <td className="border border-slate-300 px-2 py-1 ltr-num">{c.sampleDate}</td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                    {c.cultureName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                    {cultureStatusLabel(c.status)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field">
                    {c.organism || '—'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field">
                    {c.sensitiveAntibiotics || '—'}
                    {c.notes ? ` (${c.notes})` : ''}
                  </td>
                </tr>
              ))}
              {legacyCultureLabs.map((c) => (
                <tr key={c.id}>
                  <td className="border border-slate-300 px-2 py-1 ltr-num">{c.date}</td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                    {c.cultureSpecimen || 'Culture'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field">—</td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field">
                    {c.cultureOrganism || '—'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 ltr-field">
                    {c.cultureSensitivity || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* SECTION 6: Imaging Studies */}
      {(hasInitialImaging ||
        imagingStudies.length > 0 ||
        patient.ultrasoundNotes.length > 0 ||
        patient.otherRadiologyNotes.length > 0) && (
        <section className="mb-5 print-break-avoid">
          <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
            6. الأشعات والفحوصات التصويرية (Imaging)
          </h2>
          {(hasInitialImaging || imagingStudies.length > 0) && (
            <table className="w-full border-collapse border border-slate-300 text-[11px] mb-2">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1 text-right">Date</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Study</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Status</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Findings</th>
                </tr>
              </thead>
              <tbody>
                {hasInitialImaging && (
                  <tr className="bg-teal-50/40">
                    <td className="border border-slate-300 px-2 py-1 ltr-num">
                      {patient.admissionDate}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                      [Initial / الاستقبال] {patient.initialImagingType || 'Initial Imaging'}
                      {patient.initialImagingContrast
                        ? ` (${patient.initialImagingContrast})`
                        : ''}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                      Initial
                    </td>
                    <td className="border border-slate-300 px-2 py-1 whitespace-pre-wrap">
                      {patient.initialImagingFindings || '—'}
                    </td>
                  </tr>
                )}
                {imagingStudies.map((s) => (
                  <tr key={s.id}>
                    <td className="border border-slate-300 px-2 py-1 ltr-num">{s.date}</td>
                    <td className="border border-slate-300 px-2 py-1 ltr-field font-bold">
                      {s.studyType}
                      {s.contrast ? ` (${s.contrast})` : ''}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 ltr-field">
                      {s.status === 'pending' ? 'Pending' : 'Done'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 whitespace-pre-wrap">
                      {s.findings || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(patient.ultrasoundNotes.length > 0 || patient.otherRadiologyNotes.length > 0) && (
            <div className="grid grid-cols-2 gap-2">
              <div className="border border-slate-300 p-2">
                <div className="font-bold mb-1">Legacy Ultrasound:</div>
                {patient.ultrasoundNotes.length === 0
                  ? '—'
                  : patient.ultrasoundNotes.map((n) => (
                      <div key={n.id} className="mb-1 text-[11px]">
                        <strong className="ltr-num">{n.date}:</strong> {n.text}
                      </div>
                    ))}
              </div>
              <div className="border border-slate-300 p-2">
                <div className="font-bold mb-1">Legacy Other Radiology:</div>
                {patient.otherRadiologyNotes.length === 0
                  ? '—'
                  : patient.otherRadiologyNotes.map((n) => (
                      <div key={n.id} className="mb-1 text-[11px]">
                        <strong className="ltr-num">{n.date}:</strong> {n.text}
                      </div>
                    ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* SECTION 7: Hemodialysis Sessions */}
      {hdSessions.length > 0 && (
        <section className="mb-4 print-break-avoid">
          <h2 className="text-sm font-extrabold bg-teal-50 border border-teal-300 text-teal-900 px-3 py-1.5 mb-2">
            7. جلسات الغسيل الدموي (Hemodialysis Sessions)
          </h2>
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
        </section>
      )}
    </div>
  );
};
