import { validatePhysiologicalRange } from '../utils/numeric';

export interface AbgInput {
  ph: string;
  pco2: string;
  hco3: string;
  na?: string;
  cl?: string;
  albumin?: string;
}

export interface AbgAnalysisResult {
  // Step 1: Modified Henderson validity check
  hydrogenIon: number; // nEq/L
  expectedPh: number;
  phDifference: number;
  isValidSample: boolean;
  validityMessageAr: string;

  // Step 2: Primary disorder & compensation
  primaryDisorderAr: string;
  primaryDisorderEn: string;
  disorderCategory: 'normal' | 'simple' | 'mixed';
  compensationFormula?: string;
  expectedRangeText?: string;
  compensationAssessmentAr: string;
  additionalFindingsAr: string[];

  // Step 3: Anion Gap & Delta-Delta (optional)
  anionGap?: number;
  correctedAnionGap?: number;
  effectiveAnionGap?: number;
  agClassificationAr?: string;
  isHagma?: boolean;
  deltaDeltaRatio?: number | null;
  deltaDeltaInterpretationAr?: string;
}

export interface AbgCalculationOutcome {
  error?: string;
  result?: AbgAnalysisResult;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Complete Clinical ABG Analyzer:
 * 1) Modified Henderson check: [H+] = 24 * (pCO2 / HCO3), expected pH = -log10([H+] * 1e-9)
 * 2) Primary disorder + Compensation (Winter's, Metabolic Alkalosis, Acute/Chronic Respiratory)
 * 3) Anion Gap, Albumin-Corrected AG, and Delta-Delta ratio when HAGMA is present
 */
export function analyzeAbg(input: AbgInput): AbgCalculationOutcome {
  const phCheck = validatePhysiologicalRange(input.ph, 6.5, 7.9, 'الأس الهيدروجيني (pH)', {
    required: true,
    disallowZero: true
  });
  if (!phCheck.valid || phCheck.value === null) return { error: phCheck.error };

  const pco2Check = validatePhysiologicalRange(input.pco2, 5, 160, 'pCO2', {
    required: true,
    disallowZero: true
  });
  if (!pco2Check.valid || pco2Check.value === null) return { error: pco2Check.error };

  const hco3Check = validatePhysiologicalRange(input.hco3, 1, 70, 'HCO3', {
    required: true,
    disallowZero: true
  });
  if (!hco3Check.valid || hco3Check.value === null) return { error: hco3Check.error };

  const naCheck = validatePhysiologicalRange(input.na ?? '', 90, 200, 'الصوديوم (Na)');
  if (!naCheck.valid) return { error: naCheck.error };

  const clCheck = validatePhysiologicalRange(input.cl ?? '', 50, 170, 'الكلوريد (Cl)');
  if (!clCheck.valid) return { error: clCheck.error };

  const albCheck = validatePhysiologicalRange(input.albumin ?? '', 0.5, 7.0, 'الألبيومين (Albumin)');
  if (!albCheck.valid) return { error: albCheck.error };

  const ph = phCheck.value;
  const pco2 = pco2Check.value;
  const hco3 = hco3Check.value;

  // Step 1: Modified Henderson Validity Check
  const hydrogenIon = 24 * (pco2 / hco3); // nEq/L
  const expectedPh = -Math.log10(hydrogenIon * 1e-9);
  const phDifference = Math.abs(ph - expectedPh);
  const isValidSample = phDifference <= 0.05;
  const validityMessageAr = isValidSample
    ? 'العينة متسقة حسابياً وفق معادلة هندرسون المعدّلة.'
    : 'العينة غير متسقة — راجع أرقام الـ ABG';

  // Step 2: Primary disorder & compensation analysis
  let primaryDisorderAr = '';
  let primaryDisorderEn = '';
  let disorderCategory: 'normal' | 'simple' | 'mixed' = 'simple';
  let compensationFormula: string | undefined;
  let expectedRangeText: string | undefined;
  let compensationAssessmentAr = '';
  const additionalFindingsAr: string[] = [];

  const phLow = ph < 7.35;
  const phHigh = ph > 7.45;
  const pco2High = pco2 > 45;
  const pco2Low = pco2 < 35;
  const hco3Low = hco3 < 22;
  const hco3High = hco3 > 26;

  if (!phLow && !phHigh) {
    // Normal pH (7.35 - 7.45)
    if (!pco2High && !pco2Low && !hco3Low && !hco3High) {
      primaryDisorderAr = 'غازات دم طبيعية (Normal ABG)';
      primaryDisorderEn = 'Normal Acid-Base Balance';
      disorderCategory = 'normal';
      compensationAssessmentAr = 'جميع القيم الأساسية (pH, pCO2, HCO3) ضمن المعدل الطبيعي.';
    } else if ((pco2High && hco3High) || (pco2Low && hco3Low)) {
      primaryDisorderAr = 'اضطراب حمضي قاعدي مختلط متوازن ظاهرياً (أو تعويض كامل)';
      primaryDisorderEn = 'Mixed Disorder (Normal pH with opposing changes)';
      disorderCategory = 'mixed';
      compensationAssessmentAr =
        pco2High && hco3High
          ? 'ارتفاع متزامن في pCO2 و HCO3 مع pH طبيعي: يُرجّح وجود حماض تنفسي مزمن مع قلاء استقلابي مصاحب.'
          : 'انخفاض متزامن في pCO2 و HCO3 مع pH طبيعي: يُرجّح وجود قلاء تنفسي مع حماض استقلابي مصاحب.';
    } else {
      primaryDisorderAr = 'تغير طفيف في القيم مع pH طبيعي';
      primaryDisorderEn = 'Borderline / Mild Acid-Base Disturbance';
      disorderCategory = 'mixed';
      compensationAssessmentAr =
        'الـ pH ضمن النطاق الطبيعي مع انحراف بسيط في أحد المكونات؛ راجع الحالة السريرية وفجوة الأنيونات.';
    }
  } else if (phLow) {
    // Acidemia (pH < 7.35)
    if (hco3Low && pco2High) {
      primaryDisorderAr = 'حماض مختلط (استقلابي + تنفسي)';
      primaryDisorderEn = 'Mixed Metabolic & Respiratory Acidosis';
      disorderCategory = 'mixed';
      const wintersMid = 1.5 * hco3 + 8;
      compensationFormula = `Winter's: Expected pCO2 = (1.5 × ${hco3}) + 8 ± 2`;
      expectedRangeText = `${round1(wintersMid - 2)} – ${round1(wintersMid + 2)} mmHg`;
      compensationAssessmentAr = `فشل التعويض التنفسي: pCO2 المقاس (${pco2}) مرتفع بشدة فوق المتوقع مما يؤكد وجود حماض تنفسي مصاحب.`;
    } else if (hco3Low) {
      // Primary Metabolic Acidosis
      primaryDisorderAr = 'حماض استقلابي (Metabolic Acidosis)';
      primaryDisorderEn = 'Primary Metabolic Acidosis';
      const wintersMid = 1.5 * hco3 + 8;
      const lower = wintersMid - 2;
      const upper = wintersMid + 2;
      compensationFormula = `Winter's: Expected pCO2 = (1.5 × ${hco3}) + 8 ± 2`;
      expectedRangeText = `${round1(lower)} – ${round1(upper)} mmHg`;

      if (pco2 < lower) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: pCO2 المقاس (${pco2}) أقل من المتوقع (${expectedRangeText}) ← يوجد قلاء تنفسي مصاحب (Concomitant Respiratory Alkalosis).`;
      } else if (pco2 > upper) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: pCO2 المقاس (${pco2}) أعلى من المتوقع (${expectedRangeText}) ← يوجد حماض تنفسي مصاحب (Concomitant Respiratory Acidosis).`;
      } else {
        disorderCategory = 'simple';
        compensationAssessmentAr = `حماض استقلابي بسيط مع تعويض تنفسي مناسب (pCO2 المقاس ${pco2} يقع ضمن النطاق المتوقع ${expectedRangeText}).`;
      }
    } else if (pco2High) {
      // Primary Respiratory Acidosis
      primaryDisorderAr = 'حماض تنفسي (Respiratory Acidosis)';
      primaryDisorderEn = 'Primary Respiratory Acidosis';
      const deltaPco2 = pco2 - 40;
      const acuteHco3 = 24 + 0.1 * deltaPco2;
      const chronicHco3 = 24 + 0.35 * deltaPco2;
      compensationFormula = `Acute HCO3 ≈ 24 + 0.1×(pCO2-40) | Chronic HCO3 ≈ 24 + 0.35×(pCO2-40)`;
      expectedRangeText = `Acute: ${round1(acuteHco3 - 2)}–${round1(acuteHco3 + 2)} | Chronic: ${round1(chronicHco3 - 2)}–${round1(chronicHco3 + 2)} mEq/L`;

      if (hco3 < acuteHco3 - 2) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: HCO3 المقاس (${hco3}) أقل من المتوقع للحماض التنفسي الحاد ← يوجد حماض استقلابي مصاحب.`;
      } else if (hco3 <= acuteHco3 + 2) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `حماض تنفسي حاد (Acute Respiratory Acidosis) بتعويض مناسب (HCO3 المتوقع ≈ ${round1(acuteHco3)}).`;
      } else if (hco3 < chronicHco3 - 2) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `حماض تنفسي تحت حاد / حاد فوق مزمن (Acute-on-Chronic Respiratory Acidosis) حيث يقع HCO3 بين النطاق الحاد والمزمن.`;
      } else if (hco3 <= chronicHco3 + 2.5) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `حماض تنفسي مزمن (Chronic Respiratory Acidosis) مع تعويض كلوي مناسب (HCO3 المتوقع ≈ ${round1(chronicHco3)}).`;
      } else {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: HCO3 المقاس (${hco3}) أعلى من التعويض المزمن المتوقع ← يوجد قلاء استقلابي مصاحب.`;
      }
    } else {
      primaryDisorderAr = 'حماض غير نمطي (راجع القيم)';
      primaryDisorderEn = 'Acidemia with borderline pCO2/HCO3';
      disorderCategory = 'mixed';
      compensationAssessmentAr = 'الـ pH منخفض دون انحراف واضح في pCO2 أو HCO3؛ راجع صحة العينة.';
    }
  } else {
    // Alkalemia (pH > 7.45)
    if (hco3High && pco2Low) {
      primaryDisorderAr = 'قلاء مختلط (استقلابي + تنفسي)';
      primaryDisorderEn = 'Mixed Metabolic & Respiratory Alkalosis';
      disorderCategory = 'mixed';
      const expPco2 = 40 + 0.7 * (hco3 - 24);
      compensationFormula = `Expected pCO2 = 40 + 0.7 × (${hco3} - 24) ± 2`;
      expectedRangeText = `${round1(expPco2 - 2)} – ${round1(expPco2 + 2)} mmHg`;
      compensationAssessmentAr = `وجود ارتفاع في HCO3 مع انخفاض في pCO2 في آن واحد يؤكد قلاءً مختلطاً (استقلابي + تنفسي).`;
    } else if (hco3High) {
      // Primary Metabolic Alkalosis
      primaryDisorderAr = 'قلاء استقلابي (Metabolic Alkalosis)';
      primaryDisorderEn = 'Primary Metabolic Alkalosis';
      const expPco2 = 40 + 0.7 * (hco3 - 24);
      const lower = expPco2 - 2;
      const upper = expPco2 + 2;
      compensationFormula = `Expected pCO2 = 40 + 0.7 × (${hco3} - 24) ± 2`;
      expectedRangeText = `${round1(lower)} – ${round1(upper)} mmHg`;

      if (pco2 < lower) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: pCO2 المقاس (${pco2}) أقل من المتوقع (${expectedRangeText}) ← يوجد قلاء تنفسي مصاحب.`;
      } else if (pco2 > upper) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: pCO2 المقاس (${pco2}) أعلى من المتوقع (${expectedRangeText}) ← يوجد حماض تنفسي مصاحب.`;
      } else {
        disorderCategory = 'simple';
        compensationAssessmentAr = `قلاء استقلابي بسيط مع تعويض تنفسي مناسب (pCO2 المقاس ${pco2} ضمن النطاق المتوقع ${expectedRangeText}).`;
      }
    } else if (pco2Low) {
      // Primary Respiratory Alkalosis
      primaryDisorderAr = 'قلاء تنفسي (Respiratory Alkalosis)';
      primaryDisorderEn = 'Primary Respiratory Alkalosis';
      const deltaPco2 = 40 - pco2;
      const acuteHco3 = 24 - 0.2 * deltaPco2;
      const chronicHco3 = 24 - 0.45 * deltaPco2;
      compensationFormula = `Acute HCO3 ≈ 24 - 0.2×(40-pCO2) | Chronic HCO3 ≈ 24 - 0.45×(40-pCO2)`;
      expectedRangeText = `Acute: ${round1(acuteHco3 - 2)}–${round1(acuteHco3 + 2)} | Chronic: ${round1(chronicHco3 - 2)}–${round1(chronicHco3 + 2)} mEq/L`;

      if (hco3 > acuteHco3 + 2) {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: HCO3 المقاس (${hco3}) أعلى من المتوقع للقلاء التنفسي الحاد ← يوجد قلاء استقلابي مصاحب.`;
      } else if (hco3 >= acuteHco3 - 2) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `قلاء تنفسي حاد (Acute Respiratory Alkalosis) بتعويض مناسب (HCO3 المتوقع ≈ ${round1(acuteHco3)}).`;
      } else if (hco3 > chronicHco3 + 2) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `قلاء تنفسي تحت حاد (Subacute Respiratory Alkalosis) حيث يقع HCO3 بين النطاق الحاد والمزمن.`;
      } else if (hco3 >= chronicHco3 - 2) {
        disorderCategory = 'simple';
        compensationAssessmentAr = `قلاء تنفسي مزمن (Chronic Respiratory Alkalosis) مع تعويض كلوي مناسب (HCO3 المتوقع ≈ ${round1(chronicHco3)}).`;
      } else {
        disorderCategory = 'mixed';
        compensationAssessmentAr = `اضطراب مختلط: HCO3 المقاس (${hco3}) أقل من التعويض المزمن المتوقع ← يوجد حماض استقلابي مصاحب.`;
      }
    } else {
      primaryDisorderAr = 'قلاء غير نمطي (راجع القيم)';
      primaryDisorderEn = 'Alkalemia with borderline pCO2/HCO3';
      disorderCategory = 'mixed';
      compensationAssessmentAr = 'الـ pH مرتفع دون انحراف واضح في pCO2 أو HCO3؛ راجع صحة العينة.';
    }
  }

  // Step 3: Anion Gap, Albumin-Corrected AG, and Delta-Delta Ratio
  let anionGap: number | undefined;
  let correctedAnionGap: number | undefined;
  let effectiveAnionGap: number | undefined;
  let agClassificationAr: string | undefined;
  let isHagma: boolean | undefined;
  let deltaDeltaRatio: number | null | undefined;
  let deltaDeltaInterpretationAr: string | undefined;

  if (naCheck.value !== null && clCheck.value !== null) {
    const rawAg = naCheck.value - (clCheck.value + hco3);
    anionGap = round1(rawAg);
    if (albCheck.value !== null) {
      const corr = rawAg + 2.5 * (4.0 - albCheck.value);
      correctedAnionGap = round1(corr);
      effectiveAnionGap = correctedAnionGap;
    } else {
      effectiveAnionGap = anionGap;
    }

    if (effectiveAnionGap > 12) {
      isHagma = true;
      agClassificationAr = 'حماض استقلابي عالي فجوة الأنيونات (HAGMA — High Anion Gap)';
      if (disorderCategory === 'normal') {
        disorderCategory = 'mixed';
        additionalFindingsAr.push(
          'تنبيه هام: يوجد ارتفاع في فجوة الأنيونات (HAGMA خفي) رغم أن pH طبيعي!'
        );
      }

      const deltaAg = effectiveAnionGap - 12;
      const deltaHco3 = 24 - hco3;

      if (deltaHco3 <= 0) {
        deltaDeltaRatio = null;
        deltaDeltaInterpretationAr =
          'HCO3 ≥ 24 مع وجود HAGMA: يشير بقوة إلى قلاء استقلابي مصاحب (Concomitant Metabolic Alkalosis) أو حماض تنفسي مزمن سابق.';
        disorderCategory = 'mixed';
      } else {
        const dd = round2(deltaAg / deltaHco3);
        deltaDeltaRatio = dd;
        if (dd < 0.4) {
          deltaDeltaInterpretationAr =
            'النسبة < 0.4: حماض استقلابي طبيعي الفجوة (Hyperchloremic NAGMA) سائد.';
        } else if (dd < 0.8) {
          deltaDeltaInterpretationAr =
            'النسبة 0.4 – 0.8: حماض استقلابي مختلط (HAGMA + NAGMA معاً).';
          disorderCategory = 'mixed';
        } else if (dd <= 2.0) {
          deltaDeltaInterpretationAr =
            'النسبة 0.8 – 2.0: حماض استقلابي عالي الفجوة نقي (Pure HAGMA).';
        } else {
          deltaDeltaInterpretationAr =
            'النسبة > 2.0: HAGMA مع قلاء استقلابي مصاحب (أو ارتفاع مسبق في HCO3 بسبب حماض تنفسي مزمن).';
          disorderCategory = 'mixed';
        }
      }
    } else {
      isHagma = false;
      agClassificationAr =
        hco3Low
          ? 'حماض استقلابي طبيعي فجوة الأنيونات (NAGMA — Normal Anion Gap)'
          : 'فجوة الأنيونات ضمن المعدل الطبيعي (8 – 12 mEq/L)';
    }
  }

  return {
    result: {
      hydrogenIon: round1(hydrogenIon),
      expectedPh: round2(expectedPh),
      phDifference: round2(phDifference),
      isValidSample,
      validityMessageAr,
      primaryDisorderAr,
      primaryDisorderEn,
      disorderCategory,
      compensationFormula,
      expectedRangeText,
      compensationAssessmentAr,
      additionalFindingsAr,
      anionGap,
      correctedAnionGap,
      effectiveAnionGap,
      agClassificationAr,
      isHagma,
      deltaDeltaRatio,
      deltaDeltaInterpretationAr
    }
  };
}
