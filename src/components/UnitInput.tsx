import React from 'react';

interface UnitInputProps {
  label: string;
  subLabel?: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: 'text' | 'numeric' | 'decimal';
  type?: string;
  required?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Clinical numeric/vital input with an always-visible persistent label above the field
 * and an optional non-editable LTR unit suffix badge inside the input wrapper.
 */
export const UnitInput: React.FC<UnitInputProps> = ({
  label,
  subLabel,
  unit,
  value,
  onChange,
  placeholder,
  inputMode = 'decimal',
  type = 'text',
  required = false,
  compact = false,
  className = ''
}) => {
  return (
    <div className={className}>
      <label className="block mb-1">
        <span
          dir="ltr"
          className={`ltr-field block font-bold text-slate-700 dark:text-slate-200 leading-tight ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {label}
          {required ? ' *' : ''}
        </span>
        {subLabel && (
          <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
            {subLabel}
          </span>
        )}
      </label>

      <div
        dir="ltr"
        className="flex items-stretch rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 overflow-hidden transition"
      >
        <input
          type={type}
          inputMode={inputMode}
          required={required}
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`ltr-field flex-1 min-w-0 bg-transparent text-slate-900 dark:text-white font-semibold focus:outline-none ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        />
        {unit && (
          <span
            dir="ltr"
            aria-hidden="true"
            className={`shrink-0 inline-flex items-center justify-center bg-slate-100/90 dark:bg-slate-800/90 border-l border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold select-none pointer-events-none ${
              compact ? 'px-1.5 text-[10px]' : 'px-2.5 text-[11px]'
            }`}
          >
            {unit}
          </span>
        )}
      </div>
    </div>
  );
};
