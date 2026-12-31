import { normalizeNumericInput, parseNumericValue } from '../utils/numeric';

export interface KtvInput {
  preUrea: string; // Serum Urea before HD (mg/dL)
  postUrea: string; // Serum Urea after HD (mg/dL)
  sessionHours: string; // Session duration t (hours)
  ufLiters: string; // Ultrafiltration volume UF (L)
  postWeightKg: string; // Post-dialysis weight W (kg)
}

export type KtvAdequacyStatus = 'inadequate' | 'acceptable' | 'optimal';

export interface KtvResult {
  spKtV: number;
  urrPercent: number;
  ratioR: number;
  ktvStatus: KtvAdequacyStatus;
  ktvBadgeAr: string;
  urrAdequate: boolean;
  urrBadgeAr: string;
  formulaDisplay: string;
}

export interface KtvCalculationOutcome {
  error?: string;
  result?: KtvResult;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Daugirdas (1993) Second-Generation Single-Pool Kt/V & URR Calculator
 * Uses Serum Urea (mg/dL) — ratio R = Post-dialysis Urea / Pre-dialysis Urea
 * is mathematically identical for Serum Urea and BUN in matching units.
 *
 * spKt/V = -ln(R - 0.008 * t) + (4 - 3.5 * R) * (UF / W)
 * URR (%) = (1 - R) * 100
 */
export function calculateKtvUrr(input: KtvInput): KtvCalculationOutcome {
  const preUrea = parseNumericValue(normalizeNumericInput(input.preUrea));
  if (preUrea === null || preUrea <= 0) {
    return { error: 'يرجى إدخال قيمة صحيحة أكبر من صفر لـ اليوريا قبل الجلسة (Pre-dialysis Urea).' };
  }
  if (preUrea > 1000) {
    return { error: 'قيمة اليوريا قبل الجلسة خارج النطاق الفسيولوجي المقبول (حتى 1000 mg/dL).' };
  }

  const postUrea = parseNumericValue(normalizeNumericInput(input.postUrea));
  if (postUrea === null || postUrea <= 0) {
    return { error: 'يرجى إدخال قيمة صحيحة أكبر من صفر لـ اليوريا بعد الجلسة (Post-dialysis Urea).' };
  }
  if (postUrea > 1000) {
    return { error: 'قيمة اليوريا بعد الجلسة خارج النطاق الفسيولوجي المقبول (حتى 1000 mg/dL).' };
  }

  if (postUrea >= preUrea) {
    return {
      error:
        'تنبيه: قيمة اليوريا بعد الجلسة يجب أن تكون أقل من اليوريا قبل الجلسة (Post < Pre). راجع العينات أو الترتيب.'
    };
  }

  const sessionHours = parseNumericValue(normalizeNumericInput(input.sessionHours));
  if (sessionHours === null || sessionHours <= 0) {
    return { error: 'يرجى إدخال مدة جلسة صحيحة أكبر من صفر بالساعات (t).' };
  }
  if (sessionHours > 24) {
    return { error: 'مدة الجلسة خارج النطاق المقبول (حتى 24 ساعة).' };
  }

  const ufLiters = parseNumericValue(normalizeNumericInput(input.ufLiters));
  if (ufLiters === null || ufLiters < 0) {
    return { error: 'يرجى إدخال قيمة صحيحة لـ كمية السحب UF باللتر (0 أو أكبر).' };
  }
  if (ufLiters > 15) {
    return { error: 'كمية السحب (UF) خارج النطاق الفسيولوجي المقبول (0 – 15 L).' };
  }

  const postWeightKg = parseNumericValue(normalizeNumericInput(input.postWeightKg));
  if (postWeightKg === null || postWeightKg <= 0) {
    return { error: 'يرجى إدخال وزن صحيح أكبر من صفر بعد الجلسة (W بالـ kg).' };
  }
  if (postWeightKg < 2 || postWeightKg > 300) {
    return { error: 'الوزن بعد الجلسة خارج النطاق الفسيولوجي المقبول (2 – 300 kg).' };
  }

  const R = postUrea / preUrea;
  const logArgument = R - 0.008 * sessionHours;

  if (logArgument <= 0) {
    return {
      error:
        'لا يمكن حساب spKt/V لأن قيمة (R - 0.008 × t) تساوي صفراً أو سالبة. يرجى مراجعة قيم اليوريا ومدة الجلسة.'
    };
  }

  const rawSpKtv =
    -Math.log(logArgument) + (4 - 3.5 * R) * (ufLiters / postWeightKg);
  const rawUrr = (1 - R) * 100;

  if (!Number.isFinite(rawSpKtv) || !Number.isFinite(rawUrr)) {
    return { error: 'تعذر حساب النتيجة بالقيم المدخلة؛ يرجى مراجعة الأرقام.' };
  }

  const spKtV = round2(rawSpKtv);
  const urrPercent = round1(rawUrr);
  const ratioR = round3(R);

  let ktvStatus: KtvAdequacyStatus;
  let ktvBadgeAr: string;

  if (spKtV < 1.2) {
    ktvStatus = 'inadequate';
    ktvBadgeAr = 'غير كافٍ (أقل من الحد الأدنى 1.2)';
  } else if (spKtV < 1.4) {
    ktvStatus = 'acceptable';
    ktvBadgeAr = 'مقبول (حقق الحد الأدنى 1.2 — الهدف 1.4)';
  } else {
    ktvStatus = 'optimal';
    ktvBadgeAr = 'ممتاز (محقق للهدف KDOQI ≥ 1.4)';
  }

  const urrAdequate = urrPercent >= 65;
  const urrBadgeAr = urrAdequate ? 'كافٍ (≥ 65%)' : 'منخفض (< 65%)';

  return {
    result: {
      spKtV,
      urrPercent,
      ratioR,
      ktvStatus,
      ktvBadgeAr,
      urrAdequate,
      urrBadgeAr,
      formulaDisplay: `R = ${postUrea}/${preUrea} = ${ratioR} | spKt/V = -ln(${ratioR} - 0.008×${sessionHours}) + (4 - 3.5×${ratioR})×(${ufLiters}/${postWeightKg}) = ${spKtV}`
    }
  };
}
