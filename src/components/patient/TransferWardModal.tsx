import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Patient } from '../../types';
import { getCairoDateString } from '../../utils/cairoTime';
import { mergeWardLists, resolveWardSelection } from '../../utils/wards';
import { transferPatientWard } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useDepartment } from '../../contexts/DepartmentContext';
import { Modal } from '../Modal';
import { WardSelector } from '../WardSelector';

interface Props {
  open: boolean;
  onClose: () => void;
  patient: Patient;
}

export const TransferWardModal: React.FC<Props> = ({ open, onClose, patient }) => {
  const { profile } = useAuth();
  const { availableWards } = useDepartment();

  const wardOptions = useMemo(
    () => mergeWardLists(availableWards, [patient.ward]),
    [availableWards, patient.ward]
  );

  const [selectedWardOption, setSelectedWardOption] = useState(patient.ward);
  const [customWard, setCustomWard] = useState('');
  const [newBedOrRoom, setNewBedOrRoom] = useState('');
  const [transferDate, setTransferDate] = useState(() => getCairoDateString());
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const defaultNext = wardOptions.find((w) => w !== patient.ward) ?? patient.ward;
    setSelectedWardOption(defaultNext);
    setCustomWard('');
    setNewBedOrRoom('');
    setTransferDate(getCairoDateString());
    setReason('');
    setError(null);
  }, [open, patient.ward, wardOptions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || saving) return;

    const resolvedWard = resolveWardSelection(selectedWardOption, customWard);
    if (!resolvedWard) {
      setError('يرجى كتابة اسم القسم / المكان الجديد.');
      return;
    }

    const sameWard = resolvedWard === patient.ward;
    const sameBed = newBedOrRoom.trim() === (patient.bedOrRoom ?? '').trim();
    if (sameWard && sameBed) {
      setError('المريض موجود بالفعل في نفس القسم والسرير. يرجى اختيار قسم جديد أو تحديث السرير.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await transferPatientWard(
        patient.id,
        {
          fromWard: patient.ward,
          toWard: resolvedWard,
          fromBed: patient.bedOrRoom,
          toBed: newBedOrRoom.trim(),
          date: transferDate || getCairoDateString(),
          reason: reason.trim()
        },
        profile.displayName
      );
      onClose();
    } catch {
      setError('تعذر إتمام التحويل. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تحويل المريض إلى قسم آخر (Transfer)"
      subtitle={`الموقع الحالي: ${patient.ward}${patient.bedOrRoom ? ` — ${patient.bedOrRoom}` : ''}`}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <WardSelector
          label="القسم / العناية الجديدة *"
          options={wardOptions}
          selectedOption={selectedWardOption}
          customWard={customWard}
          onSelectedOptionChange={setSelectedWardOption}
          onCustomWardChange={setCustomWard}
          selectClassName="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
          inputClassName="w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الغرفة / السرير الجديد — اختياري
            </label>
            <input
              type="text"
              value={newBedOrRoom}
              onChange={(e) => setNewBedOrRoom(e.target.value)}
              placeholder="مثال: سرير عناية 4 / غرفة 2"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تاريخ التحويل (Date)
            </label>
            <input
              type="date"
              dir="ltr"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="ltr-field w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            سبب التحويل / ملاحظات (اختياري)
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثال: تحسن الحالة وخروج من العناية للداخلي / تدهور تنفسي ويحتاج عناية..."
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
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-bold transition"
          >
            <ArrowLeftRight className="w-4 h-4" />
            {saving ? 'جاري التحويل...' : 'تأكيد التحويل'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
