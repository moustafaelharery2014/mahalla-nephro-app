import { PatientSex } from '../types';
import { validatePhysiologicalRange } from '../utils/numeric';

export interface EgfrResult {
  egfr: number;
  stage: 'G1' | 'G2' | 'G3a' | 'G3b' | 'G4' | 'G5';
  stageTitleAr: string;
  stageDescEn: string;
  severity: 'good' | 'mild' | 'moderate' | 'severe' | 'critical';
  formulaDisplay: string;
}

export interface EgfrCalculationOutcome {
  error?: string;
  result?: EgfrResult;
}

/**
 * CKD-EPI 2021 Race-Free Creatinine Equation:
 * eGFR = 142 * min(Scr/k, 1)^a * max(Scr/k, 1)^(-1.200) * 0.9938^Age * multiplier
 * Female: k = 0.7, a = -0.241, multiplier = 1.012
 * Male:   k = 0.9, a = -0.302, multiplier = 1.0
 */
export function calculateEgfrCkdEpi2021(
  ageRaw: string,
  sex: PatientSex,
  scrRaw: string
): EgfrCalculationOutcome {
  const ageCheck = validatePhysiologicalRange(ageRaw, 18, 120, 'العمر (بالسنوات، للبالغين ≥ 18)', {
    required: true,
    disallowZero: true
  });
  if (!ageCheck.valid || ageCheck.value === null) {
    return { error: ageCheck.error };
  }

  const scrCheck = validatePhysiologicalRange(scrRaw, 0.1, 35, 'الكرياتينين (Cr)', {
    required: true,
    disallowZero: true
  });
  if (!scrCheck.valid || scrCheck.value === null) {
    return { error: scrCheck.error };
  }

  const age = ageCheck.value;
  const scr = scrCheck.value;

  const kappa = sex === 'female' ? 0.7 : 0.9;
  const alpha = sex === 'female' ? -0.241 : -0.302;
  const multiplier = sex === 'female' ? 1.012 : 1.0;

  const ratio = scr / kappa;
  const minPart = Math.pow(Math.min(ratio, 1), alpha);
  const maxPart = Math.pow(Math.max(ratio, 1), -1.2);
  const agePart = Math.pow(0.9938, age);

  const egfr = 142 * minPart * maxPart * agePart * multiplier;
  const rounded = Math.round(egfr * 10) / 10;

  let stage: EgfrResult['stage'];
  let stageTitleAr: string;
  let stageDescEn: string;
  let severity: EgfrResult['severity'];

  if (rounded >= 90) {
    stage = 'G1';
    stageTitleAr = 'المرحلة G1 — طبيعي أو مرتفع';
    stageDescEn = 'Normal or high (≥ 90)';
    severity = 'good';
  } else if (rounded >= 60) {
    stage = 'G2';
    stageTitleAr = 'المرحلة G2 — انخفاض بسيط';
    stageDescEn = 'Mildly decreased (60–89)';
    severity = 'mild';
  } else if (rounded >= 45) {
    stage = 'G3a';
    stageTitleAr = 'المرحلة G3a — انخفاض بسيط إلى متوسط';
    stageDescEn = 'Mildly to moderately decreased (45–59)';
    severity = 'moderate';
  } else if (rounded >= 30) {
    stage = 'G3b';
    stageTitleAr = 'المرحلة G3b — انخفاض متوسط إلى شديد';
    stageDescEn = 'Moderately to severely decreased (30–44)';
    severity = 'moderate';
  } else if (rounded >= 15) {
    stage = 'G4';
    stageTitleAr = 'المرحلة G4 — انخفاض شديد في وظائف الكلى';
    stageDescEn = 'Severely decreased (15–29)';
    severity = 'severe';
  } else {
    stage = 'G5';
    stageTitleAr = 'المرحلة G5 — فشل كلوي (ESKD)';
    stageDescEn = 'Kidney failure (< 15)';
    severity = 'critical';
  }

  return {
    result: {
      egfr: rounded,
      stage,
      stageTitleAr,
      stageDescEn,
      severity,
      formulaDisplay: `142 × min(${scr}/${kappa}, 1)^(${alpha}) × max(${scr}/${kappa}, 1)^(-1.200) × 0.9938^${age} × ${multiplier}`
    }
  };
}
