import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Save, X } from 'lucide-react';
import { AdmissionType, Patient, PatientOrigin, PatientSex } from '../../types';
import { ADMISSION_TYPE_META, ORIGIN_META } from '../../utils/constants';
import { formatDateArabic, formatTimestampCairo } from '../../utils/cairoTime';
import { normalizeNumericInput, parseNumericValue } from '../../utils/numeric';
import { formatVitalDisplay, sanitizeVitalInput, VITAL_FIELD_META } from '../../utils/vitals';
import { mergeWardLists, resolveWardSelection } from '../../utils/wards';
import { updatePatientHeader } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useDepartment } from '../../contexts/DepartmentContext';
import { WardSelector } from '../WardSelector';
import { UnitInput } from '../UnitInput';

interface Props {
  patient: Patient;
}

export const PatientDemographicsTab: React.FC<Props> = ({ patient }) => {
  const { profile } = useAuth();
  const { availableWards } = useDepartment();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(patient.name);
  const [age, setAge] = useState(patient.age !== null ? String(patient.age) : '');
  const [sex, setSex] = useState<PatientSex>(patient.sex);
  const [selectedWardOption, setSelectedWardOption] = useState(patient.ward);
  const [customWard, setCustomWard] = useState('');
  const [bedOrRoom, setBedOrRoom] = useState(patient.bedOrRoom ?? '');
  const [admissionType, setAdmissionType] = useState<AdmissionType>(patient.admissionType);
  const [followUpType, setFollowUpType] = useState(patient.followUpType);
  const [admissionDate, setAdmissionDate] = useState(patient.admissionDate);
  const [origin, setOrigin] = useState<PatientOrigin>(patient.origin);
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState(patient.provisionalDiagnosis);
  const [complaintHpi, setComplaintHpi] = useState(patient.complaintHpi);
  const [pmh, setPmh] = useState(patient.pmh);
  const [bp, setBp] = useState(sanitizeVitalInput('bp', patient.initialVitals.bp));
  const [hr, setHr] = useState(sanitizeVitalInput('hr', patient.initialVitals.hr));
  const [temp, setTemp] = useState(sanitizeVitalInput('temp', patient.initialVitals.temp));
  const [rr, setRr] = useState(sanitizeVitalInput('rr', patient.initialVitals.rr));
  const [o2Sat, setO2Sat] = useState(sanitizeVitalInput('o2Sat', patient.initialVitals.o2Sat));
  const [rbs, setRbs] = useState(sanitizeVitalInput('rbs', patient.initialVitals.rbs ?? ''));
  const [generalExam, setGeneralExam] = useState(patient.generalExam);
  const [localExam, setLocalExam] = useState(patient.localExam);

  useEffect(() => {
    if (editing) return;
    setName(patient.name);
    setAge(patient.age !== null ? String(patient.age) : '');
    setSex(patient.sex);
    setSelectedWardOption(patient.ward);
    setCustomWard('');
    setBedOrRoom(patient.bedOrRoom ?? '');
    setAdmissionType(patient.admissionType);
    setFollowUpType(patient.followUpType);
    setAdmissionDate(patient.admissionDate);
    setOrigin(patient.origin);
    setProvisionalDiagnosis(patient.provisionalDiagnosis);
    setComplaintHpi(patient.complaintHpi);
    setPmh(patient.pmh);
    setBp(sanitizeVitalInput('bp', patient.initialVitals.bp));
    setHr(sanitizeVitalInput('hr', patient.initialVitals.hr));
    setTemp(sanitizeVitalInput('temp', patient.initialVitals.temp));
    setRr(sanitizeVitalInput('rr', patient.initialVitals.rr));
    setO2Sat(sanitizeVitalInput('o2Sat', patient.initialVitals.o2Sat));
    setRbs(sanitizeVitalInput('rbs', patient.initialVitals.rbs ?? ''));
    setGeneralExam(patient.generalExam);
    setLocalExam(patient.localExam);
  }, [patient, editing]);

  const wardOptions = useMemo(
    () => mergeWardLists(availableWards, [patient.ward]),
    [availableWards, patient.ward]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !profile) return;
    if (!name.trim()) {
      setError('اسم المريض مطلوب.');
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
    setSaving(true);
    try {
      const cleanedRbs = sanitizeVitalInput('rbs', rbs);
      await updatePatientHeader(
        patient.id,
        {
          name: name.trim(),
          age: parsedAge,
          sex,
          ward: resolvedWard,
          bedOrRoom: bedOrRoom.trim(),
          admissionType,
          followUpType: followUpType.trim(),
          admissionDate,
          origin,
          provisionalDiagnosis: provisionalDiagnosis.trim(),
          complaintHpi: complaintHpi.trim(),
          pmh: pmh.trim(),
          initialVitals: {
            bp: sanitizeVitalInput('bp', bp),
            hr: sanitizeVitalInput('hr', hr),
            temp: sanitizeVitalInput('temp', temp),
            rr: sanitizeVitalInput('rr', rr),
            o2Sat: sanitizeVitalInput('o2Sat', o2Sat),
            ...(cleanedRbs ? { rbs: cleanedRbs } : {})
          },
          generalExam: generalExam.trim(),
          localExam: localExam.trim()
        },
        profile.displayName
      );
      setEditing(false);
    } catch {
      setError('تعذر حفظ التعديلات. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="font-bold text-slate-900 dark:text-white">
            تعديل البيانات والتقييم المبدئي
          </h2>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
            إلغاء
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الاسم *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                العمر
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={age}
                onChange={(e) => setAge(normalizeNumericInput(e.target.value))}
                className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                النوع
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as PatientSex)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-sm font-semibold"
              >
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <WardSelector
            options={wardOptions}
            selectedOption={selectedWardOption}
            customWard={customWard}
            onSelectedOptionChange={setSelectedWardOption}
            onCustomWardChange={setCustomWard}
          />
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              تفاصيل الغرفة / السرير — اختياري
            </label>
            <input
              type="text"
              value={bedOrRoom}
              onChange={(e) => setBedOrRoom(e.target.value)}
              placeholder="مثال: غرفة 3 — سرير 2 / سرير عناية 5"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              نوع الحجز
            </label>
            <select
              value={admissionType}
              onChange={(e) => setAdmissionType(e.target.value as AdmissionType)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {(Object.keys(ADMISSION_TYPE_META) as AdmissionType[]).map((k) => (
                <option key={k} value={k}>
                  {ADMISSION_TYPE_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              مصدر الدخول
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value as PatientOrigin)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {(Object.keys(ORIGIN_META) as PatientOrigin[]).map((k) => (
                <option key={k} value={k}>
                  {ORIGIN_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              تاريخ الدخول
            </label>
            <input
              type="date"
              dir="ltr"
              value={admissionDate}
              onChange={(e) => setAdmissionDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              نوع المتابعة (Type of FU)
            </label>
            <input
              type="text"
              value={followUpType}
              onChange={(e) => setFollowUpType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              التشخيص المبدئي (Provisional Diagnosis)
            </label>
            <input
              type="text"
              value={provisionalDiagnosis}
              onChange={(e) => setProvisionalDiagnosis(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الشكوى وتاريخ المرض (Complaint & HPI)
            </label>
            <textarea
              rows={3}
              value={complaintHpi}
              onChange={(e) => setComplaintHpi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              التاريخ المرضي السابق (PMH)
            </label>
            <textarea
              rows={3}
              value={pmh}
              onChange={(e) => setPmh(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
            العلامات الحيوية المبدئية (Initial Vitals)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <UnitInput
              compact
              label={VITAL_FIELD_META.bp.label}
              unit={VITAL_FIELD_META.bp.unit}
              placeholder={VITAL_FIELD_META.bp.placeholder}
              inputMode={VITAL_FIELD_META.bp.inputMode}
              value={bp}
              onChange={(val) => setBp(sanitizeVitalInput('bp', val))}
            />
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
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الفحص العام (General Exam)
            </label>
            <textarea
              rows={3}
              value={generalExam}
              onChange={(e) => setGeneralExam(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الفحص الموضعي (Local Exam)
            </label>
            <textarea
              rows={3}
              value={localExam}
              onChange={(e) => setLocalExam(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-sm font-bold"
          >
            <Save className="w-4 h-4" />
            {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
          <h2 className="font-bold text-slate-900 dark:text-white">
            البيانات الأساسية والتقييم المبدئي
          </h2>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
          >
            <Edit3 className="w-3.5 h-3.5" />
            تعديل البيانات
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs sm:text-sm">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">القسم / العناية</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">{patient.ward}</div>
            {patient.bedOrRoom && (
              <div className="text-[11px] font-semibold text-brand-700 dark:text-brand-400 mt-0.5">
                {patient.bedOrRoom}
              </div>
            )}
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">تاريخ الدخول</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
              {formatDateArabic(patient.admissionDate)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">مصدر الدخول</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
              {ORIGIN_META[patient.origin].label}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">نوع المتابعة (Type of FU)</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
              {patient.followUpType || '—'}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200/70 dark:border-brand-900 p-3.5">
          <div className="text-xs font-bold text-brand-800 dark:text-brand-300">
            التشخيص المبدئي (Provisional Diagnosis)
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
            {patient.provisionalDiagnosis || 'غير مسجل'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              الشكوى وتاريخ المرض (Complaint & HPI)
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {patient.complaintHpi || '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              التاريخ المرضي السابق (PMH)
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {patient.pmh || '—'}
            </p>
          </div>
        </div>

        {/* Initial Vitals */}
        <div>
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
            العلامات الحيوية المبدئية (Initial Vitals)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 ltr-field">
            {[
              { label: 'BP', value: formatVitalDisplay('bp', patient.initialVitals.bp) },
              { label: 'HR', value: formatVitalDisplay('hr', patient.initialVitals.hr) },
              { label: 'SpO2', value: formatVitalDisplay('o2Sat', patient.initialVitals.o2Sat) },
              { label: 'Temp', value: formatVitalDisplay('temp', patient.initialVitals.temp) },
              { label: 'RR', value: formatVitalDisplay('rr', patient.initialVitals.rr) },
              { label: 'RBS', value: formatVitalDisplay('rbs', patient.initialVitals.rbs) }
            ].map((v) => (
              <div
                key={v.label}
                className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2.5"
              >
                <div className="text-[11px] font-semibold text-slate-500">{v.label}</div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 ltr-num">
                  {v.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              الفحص العام (General Exam)
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {patient.generalExam || '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              الفحص الموضعي (Local Exam)
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {patient.localExam || '—'}
            </p>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <span>أُنشئ بواسطة: {patient.createdBy || '—'}</span>
          <span>
            آخر تحديث: {patient.updatedBy || '—'} • {formatTimestampCairo(patient.updatedAt)}
          </span>
        </div>
      </div>
    </div>
  );
};
