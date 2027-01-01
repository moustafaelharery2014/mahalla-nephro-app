import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'member';
export type UserStatus = 'pending' | 'approved' | 'rejected' | 'disabled';

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AdmissionType = 'primary' | 'co_admission' | 'consult_followup';
export type PatientOrigin = 'er' | 'ward_consult' | 'direct';
export type PatientSex = 'male' | 'female';
export type PatientStatus = 'active' | 'archived';
export type ArchiveOutcome = 'خرج' | 'تحويل' | 'وفاة' | 'انتهاء المتابعة';

export interface InitialVitals {
  bp: string;
  hr: string;
  temp: string;
  rr: string;
  o2Sat: string;
  rbs?: string;
}

export interface ProgressVitals {
  bp?: string;
  hr?: string;
  o2Sat?: string;
  temp?: string;
  rr?: string;
  rbs?: string;
  uopMl?: string;
  intakeMl?: string;
}

export interface RadiologyOrConsultNote {
  id: string;
  date: string;
  text: string;
  author: string;
  createdAtIso: string;
}

export interface TransferHistoryEntry {
  id: string;
  fromWard: string;
  toWard: string;
  fromBed?: string;
  toBed?: string;
  date: string; // YYYY-MM-DD
  reason?: string;
  transferredByName: string;
  createdAtIso: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number | null;
  sex: PatientSex;
  ward: string;
  bedOrRoom?: string;
  admissionType: AdmissionType;
  followUpType: string;
  admissionDate: string; // YYYY-MM-DD
  origin: PatientOrigin;
  status: PatientStatus;

  // Initial Assessment (Sheet Page 1)
  complaintTags?: string[];
  complaintHpi: string;
  pmhTags?: string[];
  pmh: string;
  provisionalDiagnosis: string;
  initialVitals: InitialVitals;
  generalExam: string;
  localExam: string;

  // Optional Initial Imaging / ER POCUS stored on patient header
  initialImagingType?: string;
  initialImagingContrast?: ImagingContrast | '';
  initialImagingFindings?: string;

  // Ward transfer history (chronological)
  transferHistory?: TransferHistoryEntry[];

  // Per-patient custom ordering of Lab table columns (core keys + custom lab names)
  labColumnOrder?: string[];

  // Legacy Tab 5 notes (append-safe timestamped notes; preserved for backwards compatibility)
  ultrasoundNotes: RadiologyOrConsultNote[];
  otherRadiologyNotes: RadiologyOrConsultNote[];
  consultationsNotes: RadiologyOrConsultNote[];

  // Daily Progress Shift Indicator (Cairo 8:00 AM shift date YYYY-MM-DD)
  lastProgressShiftDate?: string;
  lastProgressAt?: Timestamp | null;

  // Latest lab snapshot for quick calculator pre-fill
  latestLabs?: {
    cr?: number | null;
    urea?: number | null;
    rbs?: number | null;
    k?: number | null;
    na?: number | null;
    ca?: number | null;
    alb?: number | null;
    hb?: number | null;
    ph?: number | null;
    hco3?: number | null;
    pco2?: number | null;
    date?: string;
  };

  // Archive metadata
  archiveOutcome?: ArchiveOutcome;
  archiveNotes?: string;
  archivedAt?: Timestamp | null;
  archivedBy?: string;

  // Source consult reference if converted
  sourceConsultId?: string;

  // Audit fields
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export type VolumeStatus = 'Euvolemic' | 'Overloaded' | 'Depleted';
export type UrineOutputStatus = 'Adequate' | 'Oliguric' | 'Anuric';
export type VascularAccessType = 'None' | 'Femoral' | 'Jugular' | 'Subclavian' | 'Permcath' | 'AVF';
export type QuickProgressFlag =
  | 'Vitals stable'
  | 'Labs reviewed'
  | 'Need HD today'
  | 'No new complaints';

export interface ProgressNote {
  id: string;
  dateTime: string; // ISO local datetime string YYYY-MM-DDTHH:mm
  shiftDate: string; // Cairo 8AM shift date YYYY-MM-DD
  volumeStatus?: VolumeStatus;
  urineOutput?: UrineOutputStatus;
  vascularAccess?: VascularAccessType;
  quickFlags: QuickProgressFlag[];
  vitals?: ProgressVitals;
  assessment: string; // Vitals & In/Out & Clinical Assessment
  plan: string; // Plan & Modifications
  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type DrugStatus = 'active' | 'stopped' | 'adjusted';

export interface DrugRecord {
  id: string;
  name: string;
  dose: string;
  route: string;
  frequency: string;
  notes: string;
  status: DrugStatus;
  startedAt: string; // YYYY-MM-DD
  stoppedAt?: string | null;
  stoppedBy?: string | null;
  adjustedAt?: string | null;
  adjustedBy?: string | null;
  adjustmentNote?: string | null;
  previousMedicationId?: string | null;
  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type LabRecordType = 'panel' | 'urinalysis' | 'culture';

export interface LabRecord {
  id: string;
  recordType: LabRecordType;
  date: string; // YYYY-MM-DD or YYYY-MM-DD HH:mm
  // Panel fields (numeric stored as string or number; parsed via helper)
  cr?: string;
  urea?: string;
  rbs?: string;
  na?: string;
  k?: string;
  ca?: string;
  po4?: string;
  pth?: string;
  hb?: string;
  tlc?: string;
  plt?: string;
  ph?: string;
  hco3?: string;
  pco2?: string;
  // Dynamic comparable custom labs map (e.g., { ALB: '3.2', CRP: '48' })
  customLabs?: Record<string, string>;
  // Legacy free-text field (preserved read-only/optional for older documents)
  others?: string;

  // Urinalysis fields
  urineSummary?: string;
  urineProtein?: string;
  urineRbc?: string;
  urinePus?: string;
  urineCasts?: string;

  // Legacy Culture fields (preserved for backwards compatibility with older docs)
  cultureSpecimen?: string;
  cultureOrganism?: string;
  cultureSensitivity?: string;

  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type CultureStatus = 'pending' | 'positive' | 'no_growth';

export interface CultureRecord {
  id: string;
  cultureName: string;
  sampleDate: string; // YYYY-MM-DD
  status: CultureStatus;
  organism: string;
  sensitiveAntibiotics: string;
  notes: string;
  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type ImagingStatus = 'pending' | 'done';
export type ImagingContrast = 'Without Contrast' | 'With Contrast';

export interface ImagingRecord {
  id: string;
  studyType: string;
  contrast?: ImagingContrast | '';
  date: string; // YYYY-MM-DD
  status: ImagingStatus;
  findings: string;
  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type HdAccessType = 'Jugular' | 'Subclavian' | 'Femoral' | 'AVF' | 'Permcath';
export type HdAccessSide = 'Right' | 'Left';
export type HdAnticoagulation = 'Heparin' | 'Clexane' | 'Priming Only';

export interface HdSession {
  id: string;
  date: string; // YYYY-MM-DD
  duration: string; // e.g., "3.5 hrs" or formatted summary
  uf: string; // e.g., "2.0 L"
  remarks: string;

  // Enhanced structured session fields (optional for backwards compatibility)
  totalDurationHrs?: number | null;
  totalUfLiters?: number | null;
  isoUfIncluded?: boolean;
  isoUfDurationHrs?: number | null;
  isoUfLiters?: number | null;
  vascularAccessType?: HdAccessType | '';
  vascularAccessSide?: HdAccessSide | '';
  accessInsertionDate?: string;
  accessNotes?: string;
  anticoagulation?: HdAnticoagulation | '';
  anticoagulationNote?: string;

  updatedBy: string;
  updatedByName?: string;
  updatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export type ConsultType = 'er' | 'other';
export type ConsultStatus = 'in_progress' | 'converted' | 'closed';

export interface ConsultRecord {
  id: string;
  consultType: ConsultType;
  status: ConsultStatus;
  shiftDate: string; // Cairo 8:00 AM shift date YYYY-MM-DD
  patientName: string;
  age: number | null;
  sex: PatientSex;
  referringDepartment: string; // e.g., الاستقبال / الباطنة / الجراحة
  complaintHpi: string;
  complaintTags?: string[];
  pmh: string;
  pmhTags?: string[];
  provisionalDiagnosis: string;
  initialVitals: InitialVitals;
  initialLabsText: string;
  // Optional Initial Imaging / ER POCUS on Consult
  initialImagingType?: string;
  initialImagingContrast?: ImagingContrast | '';
  initialImagingFindings?: string;
  // Optional structured key labs on consult for automatic carryover
  initialCr?: string;
  initialK?: string;
  initialNa?: string;
  initialHb?: string;
  initialPh?: string;
  initialHco3?: string;
  initialPco2?: string;
  notes: string;

  // Conversion details
  convertedPatientId?: string;
  convertedWard?: string;
  convertedAdmissionType?: AdmissionType;

  // Closure details (one-time consult)
  outcome?: string;
  finalRecommendation?: string;
  resolvedAt?: Timestamp | null;
  resolvedBy?: string;

  createdBy: string;
  createdAt?: Timestamp | null;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface DepartmentSettings {
  wards: string[];
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export interface CalculatorPrefill {
  patientName?: string;
  age?: string;
  sex?: PatientSex;
  cr?: string;
  urea?: string;
  rbs?: string;
  ph?: string;
  pco2?: string;
  hco3?: string;
  na?: string;
  ca?: string;
  alb?: string;
  defaultTab?: 'egfr' | 'abg' | 'bicarb' | 'ktv' | 'osmolality' | 'corrected_na' | 'corrected_ca';
}
