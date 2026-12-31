import React from 'react';
import { CUSTOM_WARD_OPTION_LABEL, CUSTOM_WARD_VALUE } from '../utils/wards';

interface WardSelectorProps {
  options: string[];
  selectedOption: string;
  customWard: string;
  onSelectedOptionChange: (value: string) => void;
  onCustomWardChange: (value: string) => void;
  label?: string;
  selectClassName?: string;
  inputClassName?: string;
}

/**
 * Reusable hospital ward/unit selector that combines configured department wards
 * and active custom wards, plus a free-text "__custom__" option for any approved doctor.
 */
export const WardSelector: React.FC<WardSelectorProps> = ({
  options,
  selectedOption,
  customWard,
  onSelectedOptionChange,
  onCustomWardChange,
  label = 'القسم / العناية (Ward / ICU)',
  selectClassName = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500',
  inputClassName = 'w-full rounded-xl border border-brand-400 dark:border-brand-600 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500'
}) => {
  const isCustom = selectedOption === CUSTOM_WARD_VALUE;

  return (
    <div className="space-y-2">
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
          {label}
        </label>
        <select
          value={selectedOption}
          onChange={(e) => onSelectedOptionChange(e.target.value)}
          className={selectClassName}
        >
          {options.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
          <option value={CUSTOM_WARD_VALUE}>{CUSTOM_WARD_OPTION_LABEL}</option>
        </select>
      </div>

      {isCustom && (
        <div>
          <label className="block text-[11px] font-bold text-brand-700 dark:text-brand-400 mb-1">
            اسم القسم / المكان الجديد *
          </label>
          <input
            type="text"
            required
            value={customWard}
            onChange={(e) => onCustomWardChange(e.target.value)}
            placeholder="مثال: قسم النسا، باطنة حريم، عظام رجال..."
            className={inputClassName}
          />
        </div>
      )}
    </div>
  );
};
