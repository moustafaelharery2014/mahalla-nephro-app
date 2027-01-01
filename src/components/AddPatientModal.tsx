import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './Modal';
import { WardSelector } from './WardSelector';
import { UnitInput } from './UnitInput';
import { SmartBPInput } from './SmartBPInput';
import { ComplaintChecklist, PmhChecklist } from './ClinicalChecklists';
import { InitialImagingSection } from './InitialImagingSection';
import { AdmissionType, ImagingContrast, PatientOrigin, PatientSex } from '../types';
import { ADMISSION_TYPE_META, ORIGIN_META, orderComplaintTagsWithDclFirst } from '../utils/constants';
import { getCairoDateString } from '../utils/cairoTime';
import { normalizeNumericInput, parseNumericValue } from '../utils/numeric';
import { sanitizeVitalInput, VITAL_FIELD_META } from '../utils/vitals';
import { CUSTOM_WARD_VALUE, resolveWardSelection } from '../utils/wards';
import { createPatient } from '../services/firestoreService';
import { useAuth } from '../contexts/AuthContext';
import { useDepartment } from '../contexts/DepartmentContext';

interface AddPatientModalProps {
  open: boolean;
  onClose: () => void;
}

export const AddPatientModal: React.FC<AddPatientModalProps> = ({ open, onClose }) => {
  const { profile } = useAuth();
  const { availableWards } = useDepartment();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<PatientSex>('male');
  const [selectedWardOption, setSelectedWardOption] = useState(availableWards[0] ?? 'الداخلي');
  const [customWard, setCustomWard] = useState('');
  const [bedOrRoom, setBedOrRoom] = useState('');
  const [admissionType, setAdmissionType] = useState<AdmissionType>('primary');
  const [followUpType, setFollowUpType] = useState('');
  const [admissionDate, setAdmissionDate] = useState(() => getCairoDateString());
  const [origin, setOrigin] = useState<PatientOrigin>('direct');
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState('');
  const [complaintTags, setComplaintTags] = useState<string[]>([]);
  const [complaintHpi, setComplaintHpi] = useState('');
  const [pmhTags, setPmhTags] = useState<string[]>([]);
  const [pmh, setPmh] = useState('');
  const [bp, setBp] = useState('');
  const [hr, setHr] = useState('');
  const [temp, setTemp] = useState('');
  const [rr, setRr] = useState('');
  const [o2Sat, setO2Sat] = useState('');
  const [rbs, setRbs] = useState('');
  const [generalExam, setGeneralExam] = useState('');
  const [localExam, setLocalExam] = useState('');
  const [initialImagingType, setInitialImagingType] = useState('');
  const [initialImagingContrast, setInitialImagingContrast] = useState<ImagingContrast | ''>('');
  const [initialImagingFindings, setInitialImagingFindings] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      selectedWardOption !== CUSTOM_WARD_VALUE &&
      availableWards.length > 0 &&
      !availableWards.includes(selectedWardOption)
    ) {
      setSelectedWardOption(availableWards[0]);
    }
  }, [availableWards, selectedWardOption]);

  const resetForm = () => {
    setName('');
    setAge('');
    setSex('male');
    setSelectedWardOption(availableWards[0] ?? 'الداخلي');
    setCustomWard('');
    setBedOrRoom('');
    setAdmissionType('primary');
    setFollowUpType('');
    setAdmissionDate(getCairoDateString());
    setOrigin('direct');
    setProvisionalDiagnosis('');
    setComplaintTags([]);
    setComplaintHpi('');
    setPmhTags([]);
    setPmh('');
    setBp('');
    setHr('');
    setTemp('');
    setRr('');
    setO2Sat('');
    setRbs('');
    setGeneralExam('');
    setLocalExam('');
    setInitialImagingType('');
    setInitialImagingContrast('');
    setInitialImagingFindings('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile) return;
    if (!name.trim()) {
      setError('يرجى إدخال اسم المريض.');
      return;
    }

    const resolvedWard = resolveWardSelection(selectedWardOption, customWard);
    if (!resolvedWard) {
      setError('يرجى كتابة اسم القسم / المكان.');
      return;
    }

    const parsedAge = parseNumericValue(age);
    if (age.trim() && (parsedAge === null || parsedAge < 0 || parsedAge > 130)) {
      setError('يرجى إدخال عمر صحيح.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const cleanedRbs = sanitizeVitalInput('rbs', rbs);
      const id = await createPatient(
        {
          name: name.trim(),
          age: parsedAge,
          sex,
          ward: resolvedWard,
          bedOrRoom: bedOrRoom.trim(),
          admissionType,
          followUpType: followUpType.trim(),
          admissionDate: admissionDate || getCairoDateString(),
          origin,
          complaintHpi: complaintHpi.trim(),
          complaintTags: orderComplaintTagsWithDclFirst(complaintTags),
          pmh: pmh.trim(),
          pmhTags,
          provisionalDiagnosis: provisionalDiagnosis.trim(),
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
      resetForm();
      onClose();
      navigate(`/patients/${id}`);
    } catch {
      setError('تعذر إضافة المريض. تأكد من الاتصال وحاول مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="إضافة مريض جديد"
      subtitle="بيانات الدخول والتقييم المبدئي لقسم الكلى"
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder="الاسم الثلاثي أو الرباعي"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                العمر
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={age}
                onChange={(e) => setAge(normalizeNumericInput(e.target.value))}
                placeholder="55"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <WardSelector
            options={availableWards}
            selectedOption={selectedWardOption}
            customWard={customWard}
            onSelectedOptionChange={setSelectedWardOption}
            onCustomWardChange={setCustomWard}
          />
          <div className="space-y-3">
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
                نوع الحجز / المتابعة
              </label>
              <select
                value={admissionType}
                onChange={(e) => setAdmissionType(e.target.value as AdmissionType)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {(Object.keys(ADMISSION_TYPE_META) as AdmissionType[]).map((key) => (
                  <option key={key} value={key}>
                    {ADMISSION_TYPE_META[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              مصدر الدخول
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value as PatientOrigin)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {(Object.keys(ORIGIN_META) as PatientOrigin[]).map((key) => (
                <option key={key} value={key}>
                  {ORIGIN_META[key].label}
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
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نوع المتابعة (Type of FU)
            </label>
            <input
              type="text"
              value={followUpType}
              onChange={(e) => setFollowUpType(e.target.value)}
              placeholder="مثال: AKI / HD / Electrolytes"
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
            placeholder="مثال: AKI on top of CKD / Hyperkalemia / Sepsis"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        {/* Complaint & Present History with Quick Checklist (DCL first) */}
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
              placeholder="تفاصيل إضافية عن الشكوى والمدة..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Past Medical History with Quick Checklist */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              التاريخ المرضي السابق (PMH)
            </label>
            <PmhChecklist selected={pmhTags} onChange={setPmhTags} />
            <textarea
              rows={2}
              value={pmh}
              onChange={(e) => setPmh(e.target.value)}
              placeholder="ملاحظات إضافية عن التاريخ المرضي أو العمليات أو الأدوية المزمنة..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الفحص العام (General Exam)
            </label>
            <textarea
              rows={2}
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
              rows={2}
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

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold shadow-soft transition"
          >
            {submitting ? 'جاري الحفظ...' : 'حفظ وفتح الملف'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
