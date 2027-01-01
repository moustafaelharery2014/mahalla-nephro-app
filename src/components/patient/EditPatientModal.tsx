import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AdmissionType, ImagingContrast, Patient, PatientOrigin, PatientSex } from '../../types';
import { ADMISSION_TYPE_META, ORIGIN_META, orderComplaintTagsWithDclFirst } from '../../utils/constants';
import { normalizeNumericInput, parseNumericValue } from '../../utils/numeric';
import { sanitizeVitalInput, VITAL_FIELD_META } from '../../utils/vitals';
import { updatePatientHeader } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../Modal';
import { UnitInput } from '../UnitInput';
import { SmartBPInput } from '../SmartBPInput';
import { ComplaintChecklist, PmhChecklist } from '../ClinicalChecklists';
import { InitialImagingSection } from '../InitialImagingSection';

interface Props {
  open: boolean;
  onClose: () => void;
  patient: Patient;
  onSaved?: () => void;
}

export const EditPatientModal: React.FC<Props> = ({ open, onClose, patient, onSaved }) => {
  const { profile } = useAuth();

  const [name, setName] = useState(patient.name);
  const [age, setAge] = useState(patient.age !== null ? String(patient.age) : '');
  const [sex, setSex] = useState<PatientSex>(patient.sex);
  const [bedOrRoom, setBedOrRoom] = useState(patient.bedOrRoom ?? '');
  const [admissionType, setAdmissionType] = useState<AdmissionType>(patient.admissionType);
  const [followUpType, setFollowUpType] = useState(patient.followUpType);
  const [admissionDate, setAdmissionDate] = useState(patient.admissionDate);
  const [origin, setOrigin] = useState<PatientOrigin>(patient.origin);
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState(patient.provisionalDiagnosis);
  const [complaintTags, setComplaintTags] = useState<string[]>(patient.complaintTags ?? []);
  const [complaintHpi, setComplaintHpi] = useState(patient.complaintHpi);
  const [pmhTags, setPmhTags] = useState<string[]>(patient.pmhTags ?? []);
  const [pmh, setPmh] = useState(patient.pmh);
  const [bp, setBp] = useState(sanitizeVitalInput('bp', patient.initialVitals.bp));
  const [hr, setHr] = useState(sanitizeVitalInput('hr', patient.initialVitals.hr));
  const [temp, setTemp] = useState(sanitizeVitalInput('temp', patient.initialVitals.temp));
  const [rr, setRr] = useState(sanitizeVitalInput('rr', patient.initialVitals.rr));
  const [o2Sat, setO2Sat] = useState(sanitizeVitalInput('o2Sat', patient.initialVitals.o2Sat));
  const [rbs, setRbs] = useState(sanitizeVitalInput('rbs', patient.initialVitals.rbs ?? ''));
  const [generalExam, setGeneralExam] = useState(patient.generalExam);
  const [localExam, setLocalExam] = useState(patient.localExam);
  const [initialImagingType, setInitialImagingType] = useState(patient.initialImagingType ?? '');
  const [initialImagingContrast, setInitialImagingContrast] = useState<ImagingContrast | ''>(
    patient.initialImagingContrast ?? ''
  );
  const [initialImagingFindings, setInitialImagingFindings] = useState(
    patient.initialImagingFindings ?? ''
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(patient.name);
    setAge(patient.age !== null ? String(patient.age) : '');
    setSex(patient.sex);
    setBedOrRoom(patient.bedOrRoom ?? '');
    setAdmissionType(patient.admissionType);
    setFollowUpType(patient.followUpType);
    setAdmissionDate(patient.admissionDate);
    setOrigin(patient.origin);
    setProvisionalDiagnosis(patient.provisionalDiagnosis);
    setComplaintTags(patient.complaintTags ?? []);
    setComplaintHpi(patient.complaintHpi);
    setPmhTags(patient.pmhTags ?? []);
    setPmh(patient.pmh);
    setBp(sanitizeVitalInput('bp', patient.initialVitals.bp));
    setHr(sanitizeVitalInput('hr', patient.initialVitals.hr));
    setTemp(sanitizeVitalInput('temp', patient.initialVitals.temp));
    setRr(sanitizeVitalInput('rr', patient.initialVitals.rr));
    setO2Sat(sanitizeVitalInput('o2Sat', patient.initialVitals.o2Sat));
    setRbs(sanitizeVitalInput('rbs', patient.initialVitals.rbs ?? ''));
    setGeneralExam(patient.generalExam);
    setLocalExam(patient.localExam);
    setInitialImagingType(patient.initialImagingType ?? '');
    setInitialImagingContrast(patient.initialImagingContrast ?? '');
    setInitialImagingFindings(patient.initialImagingFindings ?? '');
    setError(null);
  }, [open, patient]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !profile) return;

    if (!name.trim()) {
      setError('اسم المريض مطلوب.');
      return;
    }

    const parsedAge = parseNumericValue(age);
    if (age.trim() && (parsedAge === null || parsedAge < 0 || parsedAge > 130)) {
      setError('يرجى إدخال عمر صحيح.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const cleanedRbs = sanitizeVitalInput('rbs', rbs);
      await updatePatientHeader(
        patient.id,
        {
          name: name.trim(),
          age: parsedAge,
          sex,
          bedOrRoom: bedOrRoom.trim(),
          admissionType,
          followUpType: followUpType.trim(),
          admissionDate,
          origin,
          provisionalDiagnosis: provisionalDiagnosis.trim(),
          complaintHpi: complaintHpi.trim(),
          complaintTags: orderComplaintTagsWithDclFirst(complaintTags),
          pmh: pmh.trim(),
          pmhTags,
          initialVitals: {
            bp: sanitizeVitalInput('bp', bp),
            hr: sanitizeVitalInput('hr', hr),
            temp: sanitizeVitalInput('temp', temp),
            rr: sanitizeVitalInput('rr', rr),
            o2Sat: sanitizeVitalInput('o2Sat', o2Sat),
            ...(cleanedRbs ? { rbs: cleanedRbs } : {})
          },
          generalExam: generalExam.trim(),
          localExam: localExam.trim(),
          initialImagingType: initialImagingType.trim(),
          initialImagingContrast,
          initialImagingFindings: initialImagingFindings.trim()
        },
        profile.displayName
      );
      onSaved?.();
      onClose();
    } catch {
      setError('تعذر حفظ التعديلات. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تعديل بيانات المريض والتقييم المبدئي"
      subtitle="يمكنك تصحيح البيانات الشخصية، تفاصيل الدخول، التاريخ المرضي، والفحص المبدئي. لنقل المريض إلى قسم آخر استخدم زر «تحويل قسم»."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Demographics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              اسم المريض *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                العمر (سنة)
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={age}
                onChange={(e) => setAge(normalizeNumericInput(e.target.value))}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                النوع
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as PatientSex)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
              </select>
            </div>
          </div>
        </div>

        {/* Admission Details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نوع الحجز
            </label>
            <select
              value={admissionType}
              onChange={(e) => setAdmissionType(e.target.value as AdmissionType)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {(Object.keys(ADMISSION_TYPE_META) as AdmissionType[]).map((k) => (
                <option key={k} value={k}>
                  {ADMISSION_TYPE_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              مصدر الدخول
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value as PatientOrigin)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {(Object.keys(ORIGIN_META) as PatientOrigin[]).map((k) => (
                <option key={k} value={k}>
                  {ORIGIN_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تاريخ الدخول
            </label>
            <input
              type="date"
              dir="ltr"
              value={admissionDate}
              onChange={(e) => setAdmissionDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تفاصيل الغرفة / السرير — اختياري
            </label>
            <input
              type="text"
              value={bedOrRoom}
              onChange={(e) => setBedOrRoom(e.target.value)}
              placeholder="مثال: غرفة 3 — سرير 2 / سرير عناية 5"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نوع المتابعة (Type of FU)
            </label>
            <input
              type="text"
              value={followUpType}
              onChange={(e) => setFollowUpType(e.target.value)}
              placeholder="مثال: متابعة يومية / جلسات غسيل"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            التشخيص المبدئي (Provisional Diagnosis)
          </label>
          <input
            type="text"
            value={provisionalDiagnosis}
            onChange={(e) => setProvisionalDiagnosis(e.target.value)}
            placeholder="مثال: Acute on top of CKD / Volume overload / Hyperkalemia"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        {/* Complaint & Present History with Quick Checklist */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              الشكوى وتاريخ المرض (Complaint &amp; HPI)
            </label>
            <ComplaintChecklist selected={complaintTags} onChange={setComplaintTags} />
            <textarea
              rows={2}
              value={complaintHpi}
              onChange={(e) => setComplaintHpi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              التاريخ المرضي السابق (PMH)
            </label>
            <PmhChecklist selected={pmhTags} onChange={setPmhTags} />
            <textarea
              rows={2}
              value={pmh}
              onChange={(e) => setPmh(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* Initial Vitals */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            العلامات الحيوية المبدئية (Initial Vitals)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <SmartBPInput compact value={bp} onChange={setBp} />
            <UnitInput
              compact
              label={VITAL_FIELD_META.hr.label}
              unit={VITAL_FIELD_META.hr.unit}
              placeholder={VITAL_FIELD_META.hr.placeholder}
              inputMode={VITAL_FIELD_META.hr.inputMode}
              value={hr}
              onChange={(val) => setHr(sanitizeVitalInput('hr', val))}
            />
            <UnitInput
              compact
              label={VITAL_FIELD_META.o2Sat.label}
              unit={VITAL_FIELD_META.o2Sat.unit}
              placeholder={VITAL_FIELD_META.o2Sat.placeholder}
              inputMode={VITAL_FIELD_META.o2Sat.inputMode}
              value={o2Sat}
              onChange={(val) => setO2Sat(sanitizeVitalInput('o2Sat', val))}
            />
            <UnitInput
              compact
              label={VITAL_FIELD_META.temp.label}
              unit={VITAL_FIELD_META.temp.unit}
              placeholder={VITAL_FIELD_META.temp.placeholder}
              inputMode={VITAL_FIELD_META.temp.inputMode}
              value={temp}
              onChange={(val) => setTemp(sanitizeVitalInput('temp', val))}
            />
            <UnitInput
              compact
              label={VITAL_FIELD_META.rr.label}
              unit={VITAL_FIELD_META.rr.unit}
              placeholder={VITAL_FIELD_META.rr.placeholder}
              inputMode={VITAL_FIELD_META.rr.inputMode}
              value={rr}
              onChange={(val) => setRr(sanitizeVitalInput('rr', val))}
            />
            <UnitInput
              compact
              label={VITAL_FIELD_META.rbs.label}
              unit={VITAL_FIELD_META.rbs.unit}
              placeholder={VITAL_FIELD_META.rbs.placeholder}
              inputMode={VITAL_FIELD_META.rbs.inputMode}
              value={rbs}
              onChange={(val) => setRbs(sanitizeVitalInput('rbs', val))}
            />
          </div>
        </div>

        {/* Examination */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الفحص العام (General Exam)
            </label>
            <textarea
              rows={3}
              value={generalExam}
              onChange={(e) => setGeneralExam(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الفحص الموضعي (Local Exam)
            </label>
            <textarea
              rows={3}
              value={localExam}
              onChange={(e) => setLocalExam(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* Optional Initial Imaging / ER POCUS */}
        <InitialImagingSection
          imagingType={initialImagingType}
          imagingContrast={initialImagingContrast}
          imagingFindings={initialImagingFindings}
          onChangeType={setInitialImagingType}
          onChangeContrast={setInitialImagingContrast}
          onChangeFindings={setInitialImagingFindings}
        />

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold transition"
          >
            <Save className="w-4 h-4" />
            {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
