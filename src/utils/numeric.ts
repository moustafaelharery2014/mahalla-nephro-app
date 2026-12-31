const ARABIC_INDIC_MAP: Record<string, string> = {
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
  '۹': '9',
  '،': '.',
  '٫': '.',
  ',': '.'
};

/**
 * Converts Arabic-Indic & Persian digits to ASCII (0-9) and Arabic comma to dot.
 * Keeps optional leading minus sign and a single decimal point.
 */
export function normalizeNumericInput(raw: string, allowNegative = false): string {
  if (!raw) return '';
  let converted = raw
    .trim()
    .replace(/[٠-٩۰-۹،٫,]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);

  // Strip everything except digits, dot, and optional leading minus
  converted = converted.replace(allowNegative ? /[^0-9.-]/g : /[^0-9.]/g, '');

  // Keep only a single leading minus if allowed
  if (allowNegative && converted.includes('-')) {
    const isNeg = converted.startsWith('-');
    converted = (isNeg ? '-' : '') + converted.replace(/-/g, '');
  }

  // Keep only the first decimal dot
  const firstDot = converted.indexOf('.');
  if (firstDot !== -1) {
    converted =
      converted.slice(0, firstDot + 1) +
      converted.slice(firstDot + 1).replace(/\./g, '');
  }

  return converted;
}

/**
 * Parses a numeric input after Arabic-Indic normalization.
 * Returns null if empty, NaN, or non-finite.
 */
export function parseNumericValue(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = normalizeNumericInput(raw, true);
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface RangeValidationResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

export function validatePhysiologicalRange(
  raw: string,
  min: number,
  max: number,
  labelAr: string,
  options?: { required?: boolean; disallowZero?: boolean }
): RangeValidationResult {
  const value = parseNumericValue(raw);
  if (value === null) {
    if (options?.required) {
      return { valid: false, value: null, error: `يرجى إدخال قيمة صحيحة لـ ${labelAr}` };
    }
    return { valid: true, value: null };
  }
  if (options?.disallowZero && value === 0) {
    return { valid: false, value, error: `لا يمكن أن تكون قيمة ${labelAr} صفراً` };
  }
  if (value < min || value > max) {
    return {
      valid: false,
      value,
      error: `قيمة ${labelAr} خارج النطاق الفسيولوجي المقبول (${min} – ${max})`
    };
  }
  return { valid: true, value };
}

export type LabSeverity = 'normal' | 'warning' | 'critical';

/**
 * Evaluates critical & warning highlights for key nephrology laboratory values.
 */
export function getLabSeverity(field: string, rawValue?: string | number | null): LabSeverity {
  const val = parseNumericValue(rawValue);
  if (val === null) return 'normal';

  switch (field) {
    case 'k':
      if (val >= 5.5 || val <= 3.0) return 'critical';
      if (val >= 5.1 || val <= 3.4) return 'warning';
      return 'normal';
    case 'ph':
      if (val < 7.25 || val > 7.55) return 'critical';
      if (val < 7.35 || val > 7.45) return 'warning';
      return 'normal';
    case 'na':
      if (val < 125 || val > 150) return 'critical';
      if (val < 135 || val > 145) return 'warning';
      return 'normal';
    case 'hb':
      if (val < 7.0) return 'critical';
      if (val < 10.0) return 'warning';
      return 'normal';
    case 'hco3':
      if (val < 12 || val > 38) return 'critical';
      if (val < 18 || val > 28) return 'warning';
      return 'normal';
    case 'cr':
      if (val >= 6.0) return 'critical';
      if (val >= 1.5) return 'warning';
      return 'normal';
    case 'ca':
      if (val < 7.0 || val > 12.0) return 'critical';
      if (val < 8.4 || val > 10.5) return 'warning';
      return 'normal';
    case 'plt':
      if (val < 50) return 'critical';
      if (val < 150) return 'warning';
      return 'normal';
    default:
      return 'normal';
  }
}

export type TrendDirection = 'up' | 'down' | 'same' | null;

export function compareLabTrend(
  currentRaw?: string,
  previousRaw?: string
): TrendDirection {
  const cur = parseNumericValue(currentRaw);
  const prev = parseNumericValue(previousRaw);
  if (cur === null || prev === null) return null;
  if (Math.abs(cur - prev) < 0.001) return 'same';
  return cur > prev ? 'up' : 'down';
}
