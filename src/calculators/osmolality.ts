import { validatePhysiologicalRange } from '../utils/numeric';

export interface OsmolalityInput {
  na: string; // Serum Na (mEq/L)
  urea: string; // Serum Urea (mg/dL) — NOT BUN
  glucose: string; // Random Glucose (mg/dL)
  measuredOsm?: string; // Optional Measured Osmolality (mOsm/kg)
}

export type OsmStatusLevel = 'low' | 'normal' | 'high';
export type TonicityLevel = 'hypotonic' | 'normal' | 'elevated' | 'hhs';

export interface OsmolalityResult {
  calculatedOsm: number;
  effectiveOsm: number;
  calcStatus: OsmStatusLevel;
  calcBadgeAr: string;
  tonicityLevel: TonicityLevel;
  tonicityBadgeAr: string;
  measuredOsm?: number;
  osmolarGap?: number;
  osmolarGapElevated?: boolean;
  osmolarGapBadgeAr?: string;
  formulaDisplay: string;
}

export interface OsmolalityOutcome {
  error?: string;
  result?: OsmolalityResult;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Serum Osmolality & Effective Osmolality (Tonicity) Calculator
 * Uses Serum Urea (mg/dL) — NOT BUN:
 * - Calculated Osmolality = (2 * Na) + (Glucose / 18) + (Urea / 6)
 * - Effective Osmolality (Tonicity) = (2 * Na) + (Glucose / 18)
 * - Osmolar Gap = Measured Osmolality - Calculated Osmolality (when measured is provided)
 */
export function calculateSerumOsmolality(input: OsmolalityInput): OsmolalityOutcome {
  const naCheck = validatePhysiologicalRange(input.na, 90, 200, 'الصوديوم (Na)', {
    required: true,
    disallowZero: true
  });
  if (!naCheck.valid || naCheck.value === null) return { error: naCheck.error };

  const ureaCheck = validatePhysiologicalRange(input.urea, 1, 1000, 'اليوريا (Urea)', {
    required: true,
    disallowZero: true
  });
  if (!ureaCheck.valid || ureaCheck.value === null) return { error: ureaCheck.error };

  const glucoseCheck = validatePhysiologicalRange(input.glucose, 10, 2500, 'السكر العشوائي (Glucose)', {
    required: true,
    disallowZero: true
  });
  if (!glucoseCheck.valid || glucoseCheck.value === null) return { error: glucoseCheck.error };

  const measuredCheck = validatePhysiologicalRange(
    input.measuredOsm ?? '',
    150,
    600,
    'الأسموزية المقاسة (Measured Osmolality)'
  );
  if (!measuredCheck.valid) return { error: measuredCheck.error };

  const na = naCheck.value;
  const urea = ureaCheck.value;
  const glucose = glucoseCheck.value;

  const rawCalculated = 2 * na + glucose / 18 + urea / 6;
  const rawEffective = 2 * na + glucose / 18;

  const calculatedOsm = round1(rawCalculated);
  const effectiveOsm = round1(rawEffective);

  let calcStatus: OsmStatusLevel;
  let calcBadgeAr: string;
  if (calculatedOsm < 275) {
    calcStatus = 'low';
    calcBadgeAr = 'منخفض (< 275 mOsm/kg)';
  } else if (calculatedOsm <= 295) {
    calcStatus = 'normal';
    calcBadgeAr = 'طبيعي (275–295 mOsm/kg)';
  } else {
    calcStatus = 'high';
    calcBadgeAr = 'مرتفع — High Serum Osmolality (> 295)';
  }

  let tonicityLevel: TonicityLevel;
  let tonicityBadgeAr: string;
  if (effectiveOsm >= 320) {
    tonicityLevel = 'hhs';
    tonicityBadgeAr = 'مرتفع بشدة — عتبة HHS (≥ 320 mOsm/kg)';
  } else if (effectiveOsm > 295) {
    tonicityLevel = 'elevated';
    tonicityBadgeAr = 'مرتفع التوتر (> 295 mOsm/kg)';
  } else if (effectiveOsm >= 275) {
    tonicityLevel = 'normal';
    tonicityBadgeAr = 'طبيعي (275–295 mOsm/kg)';
  } else {
    tonicityLevel = 'hypotonic';
    tonicityBadgeAr = 'منخفض التوتر (< 275 mOsm/kg)';
  }

  let measuredOsm: number | undefined;
  let osmolarGap: number | undefined;
  let osmolarGapElevated: boolean | undefined;
  let osmolarGapBadgeAr: string | undefined;

  if (measuredCheck.value !== null) {
    measuredOsm = round1(measuredCheck.value);
    osmolarGap = round1(measuredCheck.value - rawCalculated);
    osmolarGapElevated = osmolarGap > 10;
    osmolarGapBadgeAr = osmolarGapElevated
      ? 'فجوة أسموزية مرتفعة — Elevated Osmolar Gap (> 10)'
      : 'طبيعي (≤ 10 mOsm/kg)';
  }

  return {
    result: {
      calculatedOsm,
      effectiveOsm,
      calcStatus,
      calcBadgeAr,
      tonicityLevel,
      tonicityBadgeAr,
      measuredOsm,
      osmolarGap,
      osmolarGapElevated,
      osmolarGapBadgeAr,
      formulaDisplay: `(2 × ${na}) + (${glucose} / 18) + (${urea} / 6) = ${calculatedOsm} mOsm/kg`
    }
  };
}
