import { validatePhysiologicalRange } from '../utils/numeric';

export interface CorrectedNaInput {
  measuredNa: string; // Measured Na (mEq/L)
  glucose: string; // Glucose (mg/dL)
}

export interface CorrectedNaResult {
  measuredNa: number;
  glucose: number;
  noCorrectionNeeded: boolean;
  katzCorrectedNa: number; // Standard 1.6 factor
  hillierCorrectedNa?: number; // 2.4 factor shown when Glucose > 400 mg/dL
  noteAr: string;
  katzFormulaDisplay: string;
  hillierFormulaDisplay?: string;
}

export interface CorrectedNaOutcome {
  error?: string;
  result?: CorrectedNaResult;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Corrected Sodium in Hyperglycemia:
 * - If Glucose <= 100 mg/dL: no hyperglycemia correction needed (Corrected Na = Measured Na).
 * - Katz (1.6 factor): Measured Na + 1.6 * ((Glucose - 100) / 100)
 * - Hillier (2.4 factor, displayed when Glucose > 400 mg/dL): Measured Na + 2.4 * ((Glucose - 100) / 100)
 */
export function calculateCorrectedSodium(input: CorrectedNaInput): CorrectedNaOutcome {
  const naCheck = validatePhysiologicalRange(input.measuredNa, 90, 200, 'الصوديوم المقاس (Measured Na)', {
    required: true,
    disallowZero: true
  });
  if (!naCheck.valid || naCheck.value === null) return { error: naCheck.error };

  const glucoseCheck = validatePhysiologicalRange(input.glucose, 10, 2500, 'السكر (Glucose)', {
    required: true,
    disallowZero: true
  });
  if (!glucoseCheck.valid || glucoseCheck.value === null) return { error: glucoseCheck.error };

  const measuredNa = naCheck.value;
  const glucose = glucoseCheck.value;

  if (glucose <= 100) {
    return {
      result: {
        measuredNa: round1(measuredNa),
        glucose: round1(glucose),
        noCorrectionNeeded: true,
        katzCorrectedNa: round1(measuredNa),
        noteAr: 'لا يلزم تصحيح لارتفاع السكر لأن مستوى الجلوكوز ≤ 100 mg/dL (Corrected Na = Measured Na).',
        katzFormulaDisplay: `Glucose (${glucose}) ≤ 100 mg/dL → Corrected Na = ${round1(measuredNa)} mEq/L`
      }
    };
  }

  const delta100 = (glucose - 100) / 100;
  const katzCorrectedNa = round1(measuredNa + 1.6 * delta100);
  const katzFormulaDisplay = `${measuredNa} + 1.6 × ((${glucose} - 100) / 100) = ${katzCorrectedNa} mEq/L`;

  if (glucose > 400) {
    const hillierCorrectedNa = round1(measuredNa + 2.4 * delta100);
    return {
      result: {
        measuredNa: round1(measuredNa),
        glucose: round1(glucose),
        noCorrectionNeeded: false,
        katzCorrectedNa,
        hillierCorrectedNa,
        noteAr:
          'معامل التصحيح 2.4 (معادلة Hillier) أكثر دقة في حالات ارتفاع السكر الشديد و HHS (Glucose > 400 mg/dL).',
        katzFormulaDisplay,
        hillierFormulaDisplay: `${measuredNa} + 2.4 × ((${glucose} - 100) / 100) = ${hillierCorrectedNa} mEq/L`
      }
    };
  }

  return {
    result: {
      measuredNa: round1(measuredNa),
      glucose: round1(glucose),
      noCorrectionNeeded: false,
      katzCorrectedNa,
      noteAr: 'تم الحساب بمعادلة Katz القياسية (1.6 mEq/L لكل زيادة 100 mg/dL في السكر فوق 100).',
      katzFormulaDisplay
    }
  };
}
