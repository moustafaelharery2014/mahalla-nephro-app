import {
  AdmissionType,
  ArchiveOutcome,
  PatientOrigin,
  QuickProgressFlag,
  UrineOutputStatus,
  VascularAccessType,
  VolumeStatus
} from '../types';

export const DEFAULT_WARDS: string[] = [
  'الداخلي',
  'عناية الباطنة',
  'عناية القلب',
  'عناية المخ والأعصاب',
  'عناية الجراحة',
  'العناية الجديدة',
  'عروض أقسام أخرى'
];

export const ADMISSION_TYPE_META: Record<
  AdmissionType,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    barColor: string;
  }
> = {
  primary: {
    label: 'حجز أساسي - Primary',
    shortLabel: 'حجز أساسي',
    badgeClass:
      'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800',
    barColor: 'bg-teal-600'
  },
  co_admission: {
    label: 'حجز مشترك - Co-admission',
    shortLabel: 'حجز مشترك',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-800',
    barColor: 'bg-sky-600'
  },
  consult_followup: {
    label: 'متابعة عرض - Consult FU',
    shortLabel: 'متابعة عرض',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800',
    barColor: 'bg-amber-500'
  }
};

export const ORIGIN_META: Record<
  PatientOrigin,
  {
    label: string;
    badgeClass: string;
  }
> = {
  er: {
    label: 'من الاستقبال',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
  },
  ward_consult: {
    label: 'عرض داخلي',
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60'
  },
  direct: {
    label: 'دخول مباشر',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
  }
};

export const ARCHIVE_OUTCOMES: ArchiveOutcome[] = [
  'خرج',
  'تحويل',
  'وفاة',
  'انتهاء المتابعة'
];

export const CONSULT_CLOSE_OUTCOMES: string[] = [
  'خروج من الاستقبال',
  'حجز قسم آخر بدون متابعة',
  'انتهاء العرض',
  'رفض الحجز / خروج حسب الطلب'
];

export const VOLUME_STATUS_OPTIONS: VolumeStatus[] = [
  'Euvolemic',
  'Overloaded',
  'Depleted'
];

export const URINE_OUTPUT_OPTIONS: UrineOutputStatus[] = [
  'Adequate',
  'Oliguric',
  'Anuric'
];

export const VASCULAR_ACCESS_OPTIONS: VascularAccessType[] = [
  'None',
  'Jugular',
  'Subclavian',
  'Femoral',
  'Permcath',
  'AVF'
];

export const HD_ACCESS_TYPES = [
  'Jugular',
  'Subclavian',
  'Femoral',
  'AVF',
  'Permcath'
] as const;

export const HD_ACCESS_SIDES = ['Right', 'Left'] as const;

export const HD_ANTICOAGULATION_OPTIONS = [
  'Heparin',
  'Clexane',
  'Priming Only'
] as const;

export const QUICK_PROGRESS_FLAGS: QuickProgressFlag[] = [
  'Vitals stable',
  'Labs reviewed',
  'Need HD today',
  'No new complaints'
];

export const DRUG_ROUTES: string[] = ['IV', 'PO', 'SC', 'IM', 'Neb', 'SL', 'Topical', 'PR'];

export const DRUG_FREQUENCIES: string[] = [
  'OD',
  'BD',
  'TDS',
  'QID',
  'q48h',
  'PRN',
  'STAT',
  'Post-HD',
  '3x/week',
  'Continuous'
];

export const CULTURE_TYPES: string[] = [
  'Urine C&S',
  'Blood C&S',
  'Sputum C&S',
  'Catheter Tip C&S',
  'Wound / Swab C&S',
  'Ascitic / Pleural Fluid C&S',
  'CSF C&S',
  'Stool C&S'
];

export const IMAGING_STUDY_TYPES: string[] = [
  'Pelvi-abdominal & Renal U/S',
  'Renal Doppler U/S',
  'Vascular / AVF Doppler',
  'Chest X-Ray (CXR)',
  'Echocardiography (Echo)',
  'CT KUB / CT UT',
  'CT Chest',
  'CT Abdomen & Pelvis',
  'CT Brain',
  'MRI Brain',
  'MRI (Other)'
];

export const IMAGING_CONTRAST_OPTIONS = ['Without Contrast', 'With Contrast'] as const;

export function imagingRequiresContrast(studyType: string): boolean {
  const upper = studyType.trim().toUpperCase();
  if (!upper) return false;
  return (
    upper.startsWith('CT') ||
    upper.startsWith('MRI') ||
    /\bCT\b/.test(upper) ||
    /\bMRI\b/.test(upper)
  );
}

export function isUltrasoundStudy(studyType: string): boolean {
  const upper = studyType.trim().toUpperCase();
  return (
    upper.includes('U/S') ||
    upper.includes('ULTRASOUND') ||
    upper.includes('DOPPLER') ||
    upper.includes('POCUS')
  );
}

export const PMH_QUICK_TAGS: string[] = [
  'DM',
  'HTN',
  'CKD',
  'ESRD on HD',
  'IHD',
  'HF',
  'AF',
  'Stroke / CVA',
  'CLD / HCV',
  'BA / COPD',
  'SLE / Autoimmune',
  'Stones / BPH',
  'Malignancy'
];

// DCL is strictly placed FIRST for neurological priority
export const COMPLAINT_QUICK_TAGS: string[] = [
  'DCL',
  'Drowsiness',
  'Convulsions',
  'Fatigue',
  'Nausea',
  'Vomiting',
  'Diarrhea',
  'Anuria',
  'Oliguria',
  'Loin / Flank Pain',
  'Dysuria',
  'Hematuria',
  'LL / Gen. Edema',
  'Dyspnea / Orthopnea',
  'Fever',
  'Pruritus'
];

export const INITIAL_IMAGING_CHIPS: string[] = [
  'ER POCUS',
  'Pelvi-abdominal & Renal U/S',
  'CXR',
  'CT KUB',
  'CT Chest',
  'CT Brain',
  'Echo'
];

/**
 * Returns true if DCL is present in complaintTags OR as a standalone word (case-insensitive)
 * inside free-text complaint/HPI.
 */
export function hasDclAlert(complaintTags?: string[], complaintText?: string): boolean {
  if (Array.isArray(complaintTags)) {
    if (complaintTags.some((t) => t.trim().toUpperCase() === 'DCL')) return true;
  }
  if (typeof complaintText === 'string' && complaintText.trim()) {
    if (/\bDCL\b/i.test(complaintText)) return true;
  }
  return false;
}

/**
 * Ensures `DCL` ALWAYS appears FIRST in complaint tag lists if present.
 */
export function orderComplaintTagsWithDclFirst(tags?: string[]): string[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
  }
  const dclIdx = unique.findIndex((t) => t.toUpperCase() === 'DCL');
  if (dclIdx > 0) {
    const [dcl] = unique.splice(dclIdx, 1);
    unique.unshift(dcl);
  }
  return unique;
}
