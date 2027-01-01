import React from 'react';

const ARABIC_TO_WESTERN_DIGIT: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9'
};

/**
 * Pure smart Blood Pressure (BP) formatter for fast clinical entry.
 *
 * Rules:
 * - Normalizes Arabic-Indic digits (٠-٩) to Western digits (0-9).
 * - Strips invalid characters (keeps only digits and at most one '/').
 * - When typing without '/':
 *   - First digit [3-9] -> systolic is 2 digits (<100): auto-insert '/' after 2 digits (e.g., 90 -> 90/, 9060 -> 90/60).
 *   - First digit [12]  -> systolic is 3 digits (100-299): auto-insert '/' after 3 digits (e.g., 120 -> 120/, 12080 -> 120/80).
 * - Preserves manual '/' without creating duplicates ('//').
 * - Caps systolic and diastolic at 3 digits each.
 * - Smooth backspace: deleting trailing '/' (e.g., 120/ -> 120 or 90/ -> 90) does NOT re-insert '/',
 *   allowing free editing of systolic digits; typing the next digit (e.g., 1208) auto-formats to 120/8.
 */
export function formatSmartBpInput(rawNext: string, prevValue = ''): string {
  const normalizeRaw = (val: string): string => {
    const western = val.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_TO_WESTERN_DIGIT[ch] ?? ch);
    let out = '';
    let seenSlash = false;
    for (const ch of western) {
      if (ch >= '0' && ch <= '9') {
        out += ch;
      } else if (ch === '/' && !seenSlash && out.length > 0) {
        out += '/';
        seenSlash = true;
      }
    }
    return out;
  };

  const cleaned = normalizeRaw(rawNext);
  const cleanedPrev = normalizeRaw(prevValue);

  if (!cleaned) return '';

  // Smooth backspace detection: user is deleting from the end (e.g., "120/" -> "120", "90/" -> "90")
  const isDeleting =
    cleaned.length < cleanedPrev.length && cleanedPrev.startsWith(cleaned);

  if (cleaned.includes('/')) {
    const [sysRaw, diaRaw = ''] = cleaned.split('/');
    const sys = sysRaw.slice(0, 3);
    const dia = diaRaw.slice(0, 3);
    if (!sys) return '';
    return `${sys}/${dia}`;
  }

  // No slash present (pure digits)
  if (isDeleting) {
    return cleaned.slice(0, 3);
  }

  const firstDigit = cleaned[0];
  const sysLen = firstDigit === '1' || firstDigit === '2' ? 3 : 2;

  if (cleaned.length < sysLen) {
    return cleaned;
  }

  if (cleaned.length === sysLen) {
    return `${cleaned}/`;
  }

  const sys = cleaned.slice(0, sysLen);
  const dia = cleaned.slice(sysLen, sysLen + 3);
  return `${sys}/${dia}`;
}

interface SmartBPInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  subLabel?: string;
  placeholder?: string;
  required?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Smart Blood Pressure input with persistent label, fixed LTR "mmHg" unit suffix,
 * fast numeric keypad (`inputMode="numeric"`), auto-slash formatting, and smooth backspace.
 */
export const SmartBPInput: React.FC<SmartBPInputProps> = ({
  value,
  onChange,
  label = 'BP',
  subLabel,
  placeholder = '120/80',
  required = false,
  compact = false,
  className = ''
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatSmartBpInput(e.target.value, value);
    onChange(formatted);
  };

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
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required={required}
          dir="ltr"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          className={`ltr-field flex-1 min-w-0 bg-transparent text-slate-900 dark:text-white font-semibold focus:outline-none ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        />
        <span
          dir="ltr"
          aria-hidden="true"
          className={`shrink-0 inline-flex items-center justify-center bg-slate-100/90 dark:bg-slate-800/90 border-l border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold select-none pointer-events-none ${
            compact ? 'px-1.5 text-[10px]' : 'px-2.5 text-[11px]'
          }`}
        >
          mmHg
        </span>
      </div>
    </div>
  );
};
