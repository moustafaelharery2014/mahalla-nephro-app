import { LabRecord } from '../types';

export type CoreLabKey =
  | 'cr'
  | 'urea'
  | 'rbs'
  | 'na'
  | 'k'
  | 'ca'
  | 'po4'
  | 'pth'
  | 'hb'
  | 'tlc'
  | 'plt'
  | 'ph'
  | 'hco3'
  | 'pco2';

export interface LabColumnMeta {
  /** Stable identifier used in labColumnOrder: core key (e.g. 'cr') or 'custom:<Name>' */
  id: string;
  isCustom: boolean;
  coreKey?: CoreLabKey;
  label: string;
  unit?: string;
  placeholder: string;
  trend?: boolean;
}

export const CORE_LAB_COLUMNS: LabColumnMeta[] = [
  { id: 'cr', isCustom: false, coreKey: 'cr', label: 'Cr', unit: 'mg/dL', placeholder: '2.1', trend: true },
  { id: 'urea', isCustom: false, coreKey: 'urea', label: 'Urea', unit: 'mg/dL', placeholder: '110' },
  { id: 'rbs', isCustom: false, coreKey: 'rbs', label: 'RBS', unit: 'mg/dL', placeholder: '140' },
  { id: 'na', isCustom: false, coreKey: 'na', label: 'Na', unit: 'mEq/L', placeholder: '138' },
  { id: 'k', isCustom: false, coreKey: 'k', label: 'K', unit: 'mEq/L', placeholder: '4.5', trend: true },
  { id: 'ca', isCustom: false, coreKey: 'ca', label: 'Ca', unit: 'mg/dL', placeholder: '8.8' },
  { id: 'po4', isCustom: false, coreKey: 'po4', label: 'PO4', unit: 'mg/dL', placeholder: '4.5' },
  { id: 'pth', isCustom: false, coreKey: 'pth', label: 'PTH', unit: 'pg/mL', placeholder: '250' },
  { id: 'hb', isCustom: false, coreKey: 'hb', label: 'Hb', unit: 'g/dL', placeholder: '9.8', trend: true },
  { id: 'tlc', isCustom: false, coreKey: 'tlc', label: 'TLC', unit: '×10³/µL', placeholder: '8.5' },
  { id: 'plt', isCustom: false, coreKey: 'plt', label: 'PLT', unit: '×10³/µL', placeholder: '220' },
  { id: 'ph', isCustom: false, coreKey: 'ph', label: 'pH', placeholder: '7.36' },
  { id: 'hco3', isCustom: false, coreKey: 'hco3', label: 'HCO3', unit: 'mEq/L', placeholder: '20', trend: true },
  { id: 'pco2', isCustom: false, coreKey: 'pco2', label: 'pCO2', unit: 'mmHg', placeholder: '36' }
];

export interface QuickPickLabPreset {
  name: string;
  unit?: string;
  placeholder: string;
  /** If this preset maps to an existing core column, list its key so we never duplicate columns */
  coreKey?: CoreLabKey;
}

/**
 * Common Nephrology / ICU labs for the "+ إضافة تحليل" quick-pick selector.
 */
export const QUICK_PICK_LABS: QuickPickLabPreset[] = [
  { name: 'ALB', unit: 'g/dL', placeholder: '3.5' },
  { name: 'CRP', unit: 'mg/L', placeholder: '12' },
  { name: 'Ca', unit: 'mg/dL', placeholder: '8.8', coreKey: 'ca' },
  { name: 'PO4', unit: 'mg/dL', placeholder: '4.5', coreKey: 'po4' },
  { name: 'Mg', unit: 'mg/dL', placeholder: '2.0' },
  { name: 'Uric Acid', unit: 'mg/dL', placeholder: '6.5' },
  { name: 'PTH', unit: 'pg/mL', placeholder: '250', coreKey: 'pth' },
  { name: 'Ferritin', unit: 'ng/mL', placeholder: '300' },
  { name: 'TSAT', unit: '%', placeholder: '25' },
  { name: 'ESR', unit: 'mm/hr', placeholder: '40' },
  { name: 'INR/PT', placeholder: '1.1' },
  { name: 'ALT', unit: 'U/L', placeholder: '28' },
  { name: 'AST', unit: 'U/L', placeholder: '30' },
  { name: 'T. Bilirubin', unit: 'mg/dL', placeholder: '0.9' },
  { name: 'D. Bilirubin', unit: 'mg/dL', placeholder: '0.3' },
  { name: 'LDH', unit: 'U/L', placeholder: '240' },
  { name: 'D-Dimer', unit: 'µg/mL', placeholder: '0.5' },
  { name: 'Troponin', unit: 'ng/mL', placeholder: '0.02' },
  { name: 'Procalcitonin', unit: 'ng/mL', placeholder: '0.5' },
  { name: '24h Urine Protein', unit: 'mg/24h', placeholder: '1500' }
];

const QUICK_PICK_BY_LOWER = new Map<string, QuickPickLabPreset>(
  QUICK_PICK_LABS.map((p) => [p.name.toLowerCase(), p])
);

const CORE_BY_LOWER = new Map<string, LabColumnMeta>(
  CORE_LAB_COLUMNS.flatMap((c) => [
    [c.id.toLowerCase(), c],
    [c.label.toLowerCase(), c]
  ])
);

export function customLabColumnId(name: string): string {
  return `custom:${name}`;
}

export function cleanLabName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Normalizes a lab name and checks case-insensitively against core columns,
 * existing custom lab columns on the patient, and preset canonical names so
 * duplicates never split into two columns.
 */
export function resolveCustomLabName(
  raw: string,
  existingCustomNames: string[]
): { canonicalName: string; matchedCoreKey?: CoreLabKey } {
  const cleaned = cleanLabName(raw);
  if (!cleaned) return { canonicalName: '' };
  const lower = cleaned.toLowerCase();

  const coreMatch = CORE_BY_LOWER.get(lower);
  if (coreMatch?.coreKey) {
    return { canonicalName: coreMatch.label, matchedCoreKey: coreMatch.coreKey };
  }

  const existingMatch = existingCustomNames.find((n) => n.toLowerCase() === lower);
  if (existingMatch) {
    return { canonicalName: existingMatch };
  }

  const presetMatch = QUICK_PICK_BY_LOWER.get(lower);
  if (presetMatch) {
    return { canonicalName: presetMatch.name, matchedCoreKey: presetMatch.coreKey };
  }

  return { canonicalName: cleaned };
}

export function getCustomLabMeta(name: string): LabColumnMeta {
  const preset = QUICK_PICK_BY_LOWER.get(name.toLowerCase());
  return {
    id: customLabColumnId(name),
    isCustom: true,
    label: name,
    unit: preset?.unit,
    placeholder: preset?.placeholder ?? '—'
  };
}

/**
 * Collects all unique custom lab column names across a patient's panel lab records
 * (plus any extra active names), deduplicated case-insensitively in stable order.
 */
export function collectPatientCustomLabNames(
  panelLabs: LabRecord[],
  extraNames: string[] = []
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const add = (rawName: string) => {
    const cleaned = cleanLabName(rawName);
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();
    if (CORE_BY_LOWER.has(lower)) return;
    if (seen.has(lower)) return;
    seen.add(lower);
    result.push(cleaned);
  };

  // Scan chronologically oldest-first so first-added columns preserve a natural order
  for (let i = panelLabs.length - 1; i >= 0; i--) {
    const map = panelLabs[i].customLabs;
    if (!map) continue;
    for (const [key, val] of Object.entries(map)) {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        add(key);
      }
    }
  }

  for (const name of extraNames) {
    add(name);
  }

  return result;
}

/**
 * Reads a lab cell value for either a core column or a custom dynamic lab column
 * (case-insensitive fallback on customLabs keys for resilience).
 */
export function getLabCellValue(row: LabRecord, col: LabColumnMeta): string {
  if (!col.isCustom && col.coreKey) {
    return String(row[col.coreKey] ?? '');
  }
  const map = row.customLabs;
  if (!map) return '';
  if (map[col.label] !== undefined) return String(map[col.label] ?? '');
  const lower = col.label.toLowerCase();
  const matchedKey = Object.keys(map).find((k) => k.toLowerCase() === lower);
  return matchedKey ? String(map[matchedKey] ?? '') : '';
}

/**
 * Builds the ordered list of Lab columns for a patient, respecting per-patient
 * `labColumnOrder` while automatically appending any newly introduced custom columns.
 */
export function getOrderedLabColumns(
  labColumnOrder: string[] | undefined,
  customLabNames: string[]
): LabColumnMeta[] {
  const customCols = customLabNames.map(getCustomLabMeta);
  const allCols: LabColumnMeta[] = [...CORE_LAB_COLUMNS, ...customCols];

  if (!labColumnOrder || labColumnOrder.length === 0) {
    return allCols;
  }

  const byId = new Map<string, LabColumnMeta>();
  const byLowerId = new Map<string, LabColumnMeta>();
  for (const col of allCols) {
    byId.set(col.id, col);
    byLowerId.set(col.id.toLowerCase(), col);
    if (col.isCustom) {
      byLowerId.set(col.label.toLowerCase(), col);
    }
  }

  const ordered: LabColumnMeta[] = [];
  const added = new Set<string>();

  for (const rawId of labColumnOrder) {
    const col = byId.get(rawId) ?? byLowerId.get(rawId.toLowerCase());
    if (col && !added.has(col.id)) {
      ordered.push(col);
      added.add(col.id);
    }
  }

  for (const col of allCols) {
    if (!added.has(col.id)) {
      ordered.push(col);
      added.add(col.id);
    }
  }

  return ordered;
}
