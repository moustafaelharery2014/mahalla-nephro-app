import { validatePhysiologicalRange } from '../utils/numeric';

export type AmpouleSizeMl = 25 | 50;

export const BICARB_DISTRIBUTION_FACTOR = 0.5;
export const BICARB_REFERENCE_TARGET_MEQ = 24;

export interface BicarbInput {
  weightKg: string;
  currentHco3: string;
  ampouleSizeMl: AmpouleSizeMl;
}

export interface BicarbResult {
  totalDeficitMeq: number;
  initialHalfDoseMeq: number;
  totalAmpoules: number;
  initialHalfAmpoules: number;
  ampouleSizeMl: AmpouleSizeMl;
  formulaDisplay: string;
}

export interface BicarbCalculationOutcome {
  error?: string;
  noDeficit?: boolean;
  statusMessageAr?: string;
  result?: BicarbResult;
}

/**
 * Guideline-Aligned Bedside HCO3 Deficit Calculator:
 * - Fixed distribution factor = 0.5
 * - Fixed reference target = 24 mEq/L
 * - Total Deficit (mEq) = 0.5 × Weight (kg) × (24 - Current HCO3)
 * - Initial Safe Dose (50%) = Total Deficit × 0.5
 * - 8.4% NaHCO3 = 1 mEq/mL (25 mL ampoule = 25 mEq, 50 mL ampoule = 50 mEq).
 */
export function calculateBicarbDeficit(input: BicarbInput): BicarbCalculationOutcome {
  const weightCheck = validatePhysiologicalRange(input.weightKg, 2, 300, 'الوزن (kg)', {
    required: true,
    disallowZero: true
  });
  if (!weightCheck.valid || weightCheck.value === null) return { error: weightCheck.error };

  const currentCheck = validatePhysiologicalRange(input.currentHco3, 1, 60, 'HCO3 الحالي', {
    required: true,
    disallowZero: true
  });
  if (!currentCheck.valid || currentCheck.value === null) return { error: currentCheck.error };

  const weight = weightCheck.value;
  const current = currentCheck.value;

  if (current >= BICARB_REFERENCE_TARGET_MEQ) {
    return {
      noDeficit: true,
      statusMessageAr: 'لا يوجد عجز — HCO3 ≥ 24 mEq/L'
    };
  }

  const totalDeficit =
    BICARB_DISTRIBUTION_FACTOR * weight * (BICARB_REFERENCE_TARGET_MEQ - current);
  const initialHalf = totalDeficit * 0.5;
  const ampMeq = input.ampouleSizeMl; // 8.4% NaHCO3 = 1 mEq/mL

  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    result: {
      totalDeficitMeq: round1(totalDeficit),
      initialHalfDoseMeq: round1(initialHalf),
      totalAmpoules: round1(totalDeficit / ampMeq),
      initialHalfAmpoules: round1(initialHalf / ampMeq),
      ampouleSizeMl: input.ampouleSizeMl,
      formulaDisplay: `0.5 × ${weight} kg × (24 - ${current}) = ${round1(totalDeficit)} mEq`
    }
  };
}
