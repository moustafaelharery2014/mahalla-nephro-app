import { normalizeNumericInput } from './numeric';

export type VitalFieldKey =
  | 'bp'
  | 'hr'
  | 'o2Sat'
  | 'temp'
  | 'rr'
  | 'rbs'
  | 'uopMl'
  | 'intakeMl';

export interface VitalFieldMeta {
  key: VitalFieldKey;
  label: string;
  unit: string;
  placeholder: string;
  inputMode: 'text' | 'numeric' | 'decimal';
  attachWithoutSpace?: boolean;
}

export const VITAL_FIELD_META: Record<VitalFieldKey, VitalFieldMeta> = {
  bp: {
    key: 'bp',
    label: 'BP',
    unit: 'mmHg',
    placeholder: '120/80',
    inputMode: 'text'
  },
  hr: {
    key: 'hr',
    label: 'HR',
    unit: 'b/m',
    placeholder: '80',
    inputMode: 'numeric'
  },
  o2Sat: {
    key: 'o2Sat',
    label: 'SpO2',
    unit: '%',
    placeholder: '98',
    inputMode: 'numeric',
    attachWithoutSpace: true
  },
  temp: {
    key: 'temp',
    label: 'Temp',
    unit: '°C',
    placeholder: '37.0',
    inputMode: 'decimal'
  },
  rr: {
    key: 'rr',
    label: 'RR',
    unit: '/min',
    placeholder: '18',
    inputMode: 'numeric'
  },
  rbs: {
    key: 'rbs',
    label: 'RBS',
    unit: 'mg/dL',
    placeholder: '140',
    inputMode: 'decimal'
  },
  uopMl: {
    key: 'uopMl',
    label: 'UOP / 24h',
    unit: 'mL',
    placeholder: '1200',
    inputMode: 'numeric'
  },
  intakeMl: {
    key: 'intakeMl',
    label: 'Fluid Intake / 24h',
    unit: 'mL',
    placeholder: '1500',
    inputMode: 'numeric'
  }
};

const ARABIC_DIGIT_MAP: Record<string, string> = {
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
 * Strips any redundant unit text/symbols the doctor may have typed (or stored in older docs)
 * so duplicate units like "95%%" or "88 b/m b/m" never occur.
 */
export function sanitizeVitalInput(field: VitalFieldKey, raw: string): string {
  if (!raw) return '';

  // Convert Arabic/Persian digits first
  let s = raw.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch).trim();

  // Strip common redundant unit strings regardless of case
  s = s
    .replace(/\bmm\s*hg\b/gi, '')
    .replace(/\bb\s*\/\s*m\b/gi, '')
    .replace(/\bbpm\b/gi, '')
    .replace(/\/\s*min\b/gi, '')
    .replace(/\bmg\s*\/\s*dl\b/gi, '')
    .replace(/\bml\b/gi, '')
    .replace(/°\s*c\b/gi, '')
    .replace(/℃/g, '')
    .replace(/%/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (field === 'bp') {
    // Allow digits and slash for systolic/diastolic (e.g. 120/80)
    const cleaned = s.replace(/[^0-9/]/g, '');
    const firstSlash = cleaned.indexOf('/');
    if (firstSlash !== -1) {
      return cleaned.slice(0, firstSlash + 1) + cleaned.slice(firstSlash + 1).replace(/\//g, '');
    }
    return cleaned;
  }

  if (field === 'temp' || field === 'rbs') {
    return normalizeNumericInput(s);
  }

  // Integer-only vitals: hr, o2Sat, rr, uopMl, intakeMl
  return normalizeNumericInput(s).replace(/\./g, '');
}

/**
 * Formats a raw vital value cleanly with its clinical unit, never duplicating unit strings.
 * Returns empty string if no value is present.
 */
export function formatVitalWithUnit(field: VitalFieldKey, raw?: string | null): string {
  if (!raw || !raw.trim()) return '';
  const cleaned = sanitizeVitalInput(field, raw);
  if (!cleaned) return raw.trim();

  const meta = VITAL_FIELD_META[field];
  return meta.attachWithoutSpace ? `${cleaned}${meta.unit}` : `${cleaned} ${meta.unit}`;
}

/**
 * Formats a vital value for display with an em-dash fallback when empty.
 */
export function formatVitalDisplay(field: VitalFieldKey, raw?: string | null): string {
  return formatVitalWithUnit(field, raw) || '—';
}
