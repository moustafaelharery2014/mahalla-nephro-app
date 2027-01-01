import { validatePhysiologicalRange } from '../utils/numeric';

export interface CorrectedCaInput {
  totalCa: string; // Total Serum Calcium (mg/dL)
  albumin: string; // Serum Albumin (g/dL)
}

export type CorrectedCaStatus = 'hypo' | 'normal' | 'hyper';

export interface CorrectedCaResult {
  totalCa: number;
  albumin: number;
  correctedCa: number; // rounded to 2 decimals
  status: CorrectedCaStatus;
  statusLabelAr: string;
  statusLabelEn: string;
  albuminNormalOrHigh: boolean;
  albuminNoteAr?: string;
  formulaDisplay: string;
}

export interface CorrectedCaOutcome {
  error?: string;
  result?: CorrectedCaResult;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Corrected Calcium (Payne Formula):
 *   Corrected Ca (mg/dL) = Measured Total Ca + 0.8 * (4.0 - Serum Albumin)
 *
 * Physiological ranges:
 *   Total Serum Calcium: 2.0 – 20.0 mg/dL
 *   Serum Albumin: 0.5 – 7.0 g/dL
 *
 * Reference classification:
 *   < 8.5 mg/dL   -> Hypocalcemia (نقص كالسيوم)
 *   8.5 – 10.5    -> Normal (طبيعي)
 *   > 10.5 mg/dL  -> Hypercalcemia (ارتفاع كالسيوم)
 */
export function calculateCorrectedCalcium(input: CorrectedCaInput): CorrectedCaOutcome {
  const caCheck = validatePhysiologicalRange(
    input.totalCa,
    2.0,
    20.0,
    'الكالسيوم الكلي (Total Serum Calcium)',
    { required: true, disallowZero: true }
  );
  if (!caCheck.valid || caCheck.value === null) return { error: caCheck.error };

  const albCheck = validatePhysiologicalRange(
    input.albumin,
    0.5,
    7.0,
    'الألبومين (Serum Albumin)',
    { required: true, disallowZero: true }
  );
  if (!albCheck.valid || albCheck.value === null) return { error: albCheck.error };

  const totalCa = caCheck.value;
  const albumin = albCheck.value;
  const correctedCa = round2(totalCa + 0.8 * (4.0 - albumin));

  let status: CorrectedCaStatus;
  let statusLabelAr: string;
  let statusLabelEn: string;

  if (correctedCa < 8.5) {
    status = 'hypo';
    statusLabelAr = 'نقص كالسيوم';
    statusLabelEn = 'Hypocalcemia (< 8.5 mg/dL)';
  } else if (correctedCa <= 10.5) {
    status = 'normal';
    statusLabelAr = 'طبيعي';
    statusLabelEn = 'Normal (8.5 – 10.5 mg/dL)';
  } else {
    status = 'hyper';
    statusLabelAr = 'ارتفاع كالسيوم';
    statusLabelEn = 'Hypercalcemia (> 10.5 mg/dL)';
  }

  const albuminNormalOrHigh = albumin >= 4.0;
  const albuminNoteAr = albuminNormalOrHigh
    ? 'ملاحظة: تصحيح الكالسيوم بالألبومين (معادلة Payne) يُستخدم أساساً في حالات نقص الألبومين (Albumin < 4.0 g/dL).'
    : undefined;

  const deltaAlb = round2(4.0 - albumin);
  const formulaDisplay = `${totalCa} + 0.8 × (4.0 - ${albumin}) = ${totalCa} + 0.8 × (${deltaAlb}) = ${correctedCa.toFixed(2)} mg/dL`;

  return {
    result: {
      totalCa: round2(totalCa),
      albumin: round2(albumin),
      correctedCa,
      status,
      statusLabelAr,
      statusLabelEn,
      albuminNormalOrHigh,
      albuminNoteAr,
      formulaDisplay
    }
  };
}
