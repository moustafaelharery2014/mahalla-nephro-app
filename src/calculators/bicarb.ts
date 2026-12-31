import { validatePhysiologicalRange } from '../utils/numeric';

export type AmpouleSizeMl = 25 | 50;

export interface BicarbInput {
  weightKg: string;
  currentHco3: string;
  targetHco3: string;
  distributionFactor: string;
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
  result?: BicarbResult;
}

/**
 * Bicarbonate Deficit Calculator:
 * Total Deficit (mEq) = Distribution Factor (default 0.5) × Weight (kg) × (Target HCO3 - Current HCO3)
 * 8.4% Sodium Bicarbonate = 1 mEq/mL (25 mL ampoule = 25 mEq, 50 mL ampoule = 50 mEq).
 */
export function calculateBicarbDeficit(input: BicarbInput): BicarbCalculationOutcome {
  const weightCheck = validatePhysiologicalRange(input.weightKg, 2, 300, 'الوزن (كجم)', {
    required: true,
    disallowZero: true
  });
  if (!weightCheck.valid || weightCheck.value === null) return { error: weightCheck.error };

  const currentCheck = validatePhysiologicalRange(input.currentHco3, 1, 45, 'HCO3 الحالي', {
    required: true,
    disallowZero: true
  });
  if (!currentCheck.valid || currentCheck.value === null) return { error: currentCheck.error };

  const targetCheck = validatePhysiologicalRange(input.targetHco3, 5, 35, 'HCO3 المستهدف', {
    required: true,
    disallowZero: true
  });
  if (!targetCheck.valid || targetCheck.value === null) return { error: targetCheck.error };

  const distCheck = validatePhysiologicalRange(
    input.distributionFactor,
    0.2,
    1.0,
    'معامل التوزيع (Distribution Factor)',
    { required: true, disallowZero: true }
  );
  if (!distCheck.valid || distCheck.value === null) return { error: distCheck.error };

  const weight = weightCheck.value;
  const current = currentCheck.value;
  const target = targetCheck.value;
  const factor = distCheck.value;

  if (target <= current) {
    return {
      error: 'قيمة HCO3 المستهدفة يجب أن تكون أكبر من القيمة الحالية لحساب العجز.'
    };
  }

  const totalDeficit = factor * weight * (target - current);
  const initialHalf = totalDeficit / 2;
  const ampMeq = input.ampouleSizeMl; // 8.4% = 1 mEq/mL

  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    result: {
      totalDeficitMeq: round1(totalDeficit),
      initialHalfDoseMeq: round1(initialHalf),
      totalAmpoules: round1(totalDeficit / ampMeq),
      initialHalfAmpoules: round1(initialHalf / ampMeq),
      ampouleSizeMl: input.ampouleSizeMl,
      formulaDisplay: `${factor} × ${weight} kg × (${target} - ${current}) = ${round1(totalDeficit)} mEq`
    }
  };
}
