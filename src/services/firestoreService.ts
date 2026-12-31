import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import {
  AdmissionType,
  ArchiveOutcome,
  ConsultRecord,
  CultureRecord,
  DepartmentSettings,
  DrugRecord,
  HdSession,
  ImagingRecord,
  LabRecord,
  Patient,
  ProgressNote,
  RadiologyOrConsultNote,
  TransferHistoryEntry,
  UserProfile,
  UserRole,
  UserStatus
} from '../types';
import { DEFAULT_WARDS } from '../utils/constants';
import { getCairoDateString, getCairoShiftDate } from '../utils/cairoTime';
import { parseNumericValue } from '../utils/numeric';
import { mergeWardLists, normalizeWardName } from '../utils/wards';
import { requireDb } from './firebase';

// ============================================================================
// Department Settings (Wards / ICUs)
// ============================================================================

export function subscribeDepartmentSettings(
  onData: (settings: DepartmentSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const ref = doc(db, 'settings', 'department');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const rawWards =
          Array.isArray(data.wards) && data.wards.length > 0
            ? (data.wards as string[])
            : DEFAULT_WARDS;
        const wards = mergeWardLists(rawWards);
        onData({
          wards: wards.length > 0 ? wards : DEFAULT_WARDS,
          updatedBy: data.updatedBy,
          updatedAt: data.updatedAt ?? null
        });
      } else {
        onData({ wards: DEFAULT_WARDS });
      }
    },
    (err) => {
      onError?.(err);
      onData({ wards: DEFAULT_WARDS });
    }
  );
}

export async function saveDepartmentWards(wards: string[], actorName: string): Promise<void> {
  const db = requireDb();
  const cleaned = mergeWardLists(wards);
  await setDoc(
    doc(db, 'settings', 'department'),
    {
      wards: cleaned.length > 0 ? cleaned : DEFAULT_WARDS,
      updatedBy: actorName,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

// ============================================================================
// Users & Admin Management
// ============================================================================

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'users'));
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: data.uid ?? d.id,
          displayName: data.displayName ?? '',
          username: data.username ?? '',
          role: (data.role as UserRole) ?? 'member',
          status: (data.status as UserStatus) ?? 'pending',
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null
        };
      });
      // Sort: pending first, then approved admins, then approved members, then disabled/rejected
      const statusWeight: Record<UserStatus, number> = {
        pending: 0,
        approved: 1,
        disabled: 2,
        rejected: 3
      };
      list.sort((a, b) => {
        const sw = statusWeight[a.status] - statusWeight[b.status];
        if (sw !== 0) return sw;
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.displayName.localeCompare(b.displayName, 'ar');
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribePendingUsers(
  onData: (pendingUsers: UserProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'users'), where('status', '==', 'pending'));
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: data.uid ?? d.id,
          displayName: data.displayName ?? '',
          username: data.username ?? '',
          role: (data.role as UserRole) ?? 'member',
          status: (data.status as UserStatus) ?? 'pending',
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null
        };
      });
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export async function updateUserStatus(uid: string, status: UserStatus): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'users', uid), {
    status,
    updatedAt: serverTimestamp()
  });
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'users', uid), {
    role,
    updatedAt: serverTimestamp()
  });
}

export async function deleteUserProfileAdmin(uid: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, 'users', uid));
}

// ============================================================================
// Patients (Active Real-Time + Lazy Paginated Archive + CRUD)
// ============================================================================

function mapPatientDoc(id: string, data: Record<string, unknown>): Patient {
  const vitals = (data.initialVitals as Record<string, string> | undefined) ?? {};
  const rawWard = String(data.ward ?? DEFAULT_WARDS[0]);
  const normalizedWard = normalizeWardName(rawWard) || DEFAULT_WARDS[0];
  const rawBedOrRoom =
    typeof data.bedOrRoom === 'string' ? data.bedOrRoom.trim() : '';
  const transferHistory = Array.isArray(data.transferHistory)
    ? (data.transferHistory as TransferHistoryEntry[])
    : [];
  const labColumnOrder = Array.isArray(data.labColumnOrder)
    ? (data.labColumnOrder.filter((v): v is string => typeof v === 'string'))
    : undefined;

  return {
    id,
    name: String(data.name ?? ''),
    age: typeof data.age === 'number' ? data.age : null,
    sex: (data.sex as 'male' | 'female') ?? 'male',
    ward: normalizedWard,
    ...(rawBedOrRoom ? { bedOrRoom: rawBedOrRoom } : {}),
    admissionType: (data.admissionType as AdmissionType) ?? 'primary',
    followUpType: String(data.followUpType ?? ''),
    admissionDate: String(data.admissionDate ?? getCairoDateString()),
    origin: (data.origin as Patient['origin']) ?? 'direct',
    status: (data.status as Patient['status']) ?? 'active',
    complaintHpi: String(data.complaintHpi ?? ''),
    pmh: String(data.pmh ?? ''),
    provisionalDiagnosis: String(data.provisionalDiagnosis ?? ''),
    initialVitals: {
      bp: vitals.bp ?? '',
      hr: vitals.hr ?? '',
      temp: vitals.temp ?? '',
      rr: vitals.rr ?? '',
      o2Sat: vitals.o2Sat ?? '',
      ...(vitals.rbs ? { rbs: vitals.rbs } : {})
    },
    generalExam: String(data.generalExam ?? ''),
    localExam: String(data.localExam ?? ''),
    ...(transferHistory.length > 0 ? { transferHistory } : {}),
    ...(labColumnOrder && labColumnOrder.length > 0 ? { labColumnOrder } : {}),
    ultrasoundNotes: Array.isArray(data.ultrasoundNotes)
      ? (data.ultrasoundNotes as RadiologyOrConsultNote[])
      : [],
    otherRadiologyNotes: Array.isArray(data.otherRadiologyNotes)
      ? (data.otherRadiologyNotes as RadiologyOrConsultNote[])
      : [],
    consultationsNotes: Array.isArray(data.consultationsNotes)
      ? (data.consultationsNotes as RadiologyOrConsultNote[])
      : [],
    lastProgressShiftDate: data.lastProgressShiftDate
      ? String(data.lastProgressShiftDate)
      : undefined,
    lastProgressAt: (data.lastProgressAt as Timestamp | null) ?? null,
    latestLabs: data.latestLabs as Patient['latestLabs'],
    archiveOutcome: data.archiveOutcome as ArchiveOutcome | undefined,
    archiveNotes: data.archiveNotes ? String(data.archiveNotes) : undefined,
    archivedAt: (data.archivedAt as Timestamp | null) ?? null,
    archivedBy: data.archivedBy ? String(data.archivedBy) : undefined,
    sourceConsultId: data.sourceConsultId ? String(data.sourceConsultId) : undefined,
    createdBy: String(data.createdBy ?? ''),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedBy: String(data.updatedBy ?? ''),
    updatedAt: (data.updatedAt as Timestamp | null) ?? null
  };
}

export function subscribeActivePatients(
  onData: (patients: Patient[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients'), where('status', '==', 'active'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapPatientDoc(d.id, d.data()));
      list.sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribePatientById(
  patientId: string,
  onData: (patient: Patient | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  return onSnapshot(
    doc(db, 'patients', patientId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapPatientDoc(snap.id, snap.data()));
    },
    (err) => onError?.(err)
  );
}

export interface ArchivedPageResult {
  patients: Patient[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

/**
 * Lazily loads archived patients 20 at a time ONLY when Archive tab is opened.
 * Falls back cleanly if composite index (status + archivedAt) has not yet been deployed.
 */
export async function fetchArchivedPatientsPage(
  cursor?: DocumentSnapshot | null,
  pageSize = 20
): Promise<ArchivedPageResult> {
  const db = requireDb();
  try {
    const constraints = [
      where('status', '==', 'archived'),
      orderBy('archivedAt', 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize + 1)
    ];
    const snap = await getDocs(query(collection(db, 'patients'), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const slice = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      patients: slice.map((d) => mapPatientDoc(d.id, d.data())),
      lastDoc: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore
    };
  } catch {
    // Fallback without orderBy when composite index isn't provisioned yet
    const snap = await getDocs(
      query(collection(db, 'patients'), where('status', '==', 'archived'))
    );
    const all = snap.docs.map((d) => mapPatientDoc(d.id, d.data()));
    all.sort((a, b) => {
      const ta = a.archivedAt?.toMillis?.() ?? a.updatedAt?.toMillis?.() ?? 0;
      const tb = b.archivedAt?.toMillis?.() ?? b.updatedAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return {
      patients: all,
      lastDoc: null,
      hasMore: false
    };
  }
}

export type NewPatientInput = Omit<
  Patient,
  | 'id'
  | 'status'
  | 'ultrasoundNotes'
  | 'otherRadiologyNotes'
  | 'consultationsNotes'
  | 'createdAt'
  | 'updatedAt'
  | 'createdBy'
  | 'updatedBy'
>;

export async function createPatient(
  input: NewPatientInput,
  actorName: string
): Promise<string> {
  const db = requireDb();
  const normalizedWard = normalizeWardName(input.ward) || DEFAULT_WARDS[0];
  const cleanedBedOrRoom = input.bedOrRoom ? input.bedOrRoom.trim() : '';
  const ref = await addDoc(collection(db, 'patients'), {
    ...input,
    ward: normalizedWard,
    bedOrRoom: cleanedBedOrRoom,
    status: 'active',
    ultrasoundNotes: [],
    otherRadiologyNotes: [],
    consultationsNotes: [],
    createdBy: actorName,
    createdAt: serverTimestamp(),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export async function updatePatientHeader(
  patientId: string,
  patch: Partial<Patient>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const { id: _ignore, ...rest } = patch as Partial<Patient> & { id?: string };
  const payload: Record<string, unknown> = { ...rest };
  if (typeof rest.ward === 'string') {
    payload.ward = normalizeWardName(rest.ward) || DEFAULT_WARDS[0];
  }
  if (rest.bedOrRoom !== undefined) {
    payload.bedOrRoom = rest.bedOrRoom ? rest.bedOrRoom.trim() : '';
  }
  await updateDoc(doc(db, 'patients', patientId), {
    ...payload,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function transferPatientWard(
  patientId: string,
  transfer: {
    fromWard: string;
    toWard: string;
    fromBed?: string;
    toBed?: string;
    date: string;
    reason?: string;
  },
  actorName: string
): Promise<void> {
  const db = requireDb();
  const normalizedToWard = normalizeWardName(transfer.toWard) || DEFAULT_WARDS[0];
  const normalizedFromWard = normalizeWardName(transfer.fromWard) || transfer.fromWard;
  const cleanedFromBed = transfer.fromBed?.trim() || '';
  const cleanedToBed = transfer.toBed?.trim() || '';
  const cleanedReason = transfer.reason?.trim() || '';

  const entry: TransferHistoryEntry = {
    id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    fromWard: normalizedFromWard,
    toWard: normalizedToWard,
    ...(cleanedFromBed ? { fromBed: cleanedFromBed } : {}),
    ...(cleanedToBed ? { toBed: cleanedToBed } : {}),
    date: transfer.date || getCairoDateString(),
    ...(cleanedReason ? { reason: cleanedReason } : {}),
    transferredByName: actorName,
    createdAtIso: new Date().toISOString()
  };

  await updateDoc(doc(db, 'patients', patientId), {
    ward: normalizedToWard,
    bedOrRoom: cleanedToBed,
    transferHistory: arrayUnion(entry),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function updatePatientLabColumnOrder(
  patientId: string,
  order: string[],
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId), {
    labColumnOrder: order,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function appendPatientTab5Note(
  patientId: string,
  field: 'ultrasoundNotes' | 'otherRadiologyNotes' | 'consultationsNotes',
  note: RadiologyOrConsultNote,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId), {
    [field]: arrayUnion(note),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function archivePatient(
  patientId: string,
  outcome: ArchiveOutcome,
  archiveNotes: string,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId), {
    status: 'archived',
    archiveOutcome: outcome,
    archiveNotes: archiveNotes.trim(),
    archivedAt: serverTimestamp(),
    archivedBy: actorName,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function restoreArchivedPatient(
  patientId: string,
  ward: string,
  actorName: string,
  bedOrRoom?: string
): Promise<void> {
  const db = requireDb();
  const normalizedWard = normalizeWardName(ward) || DEFAULT_WARDS[0];
  await updateDoc(doc(db, 'patients', patientId), {
    status: 'active',
    ward: normalizedWard,
    ...(bedOrRoom !== undefined ? { bedOrRoom: bedOrRoom.trim() } : {}),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

/**
 * Admin-only hard delete of a patient and all 6 subcollections.
 */
export async function hardDeletePatientAdmin(patientId: string): Promise<void> {
  const db = requireDb();
  const subNames = [
    'progressNotes',
    'drugs',
    'labs',
    'hdSessions',
    'cultures',
    'imaging'
  ] as const;
  for (const sub of subNames) {
    const snap = await getDocs(collection(db, 'patients', patientId, sub));
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await deleteDoc(doc(db, 'patients', patientId));
}

// ============================================================================
// Subcollection 1: Daily Progress Notes (patients/{id}/progressNotes)
// ============================================================================

export function subscribeProgressNotes(
  patientId: string,
  onData: (notes: ProgressNote[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'progressNotes'));
  return onSnapshot(
    q,
    (snap) => {
      const list: ProgressNote[] = snap.docs.map((d) => {
        const data = d.data();
        const vitals = data.vitals as ProgressNote['vitals'] | undefined;
        return {
          id: d.id,
          dateTime: String(data.dateTime ?? ''),
          shiftDate: String(data.shiftDate ?? ''),
          volumeStatus: data.volumeStatus,
          urineOutput: data.urineOutput,
          vascularAccess: data.vascularAccess,
          quickFlags: Array.isArray(data.quickFlags) ? data.quickFlags : [],
          ...(vitals ? { vitals } : {}),
          assessment: String(data.assessment ?? ''),
          plan: String(data.plan ?? ''),
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      list.sort((a, b) => (b.dateTime || '').localeCompare(a.dateTime || ''));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export async function addProgressNote(
  patientId: string,
  note: Omit<ProgressNote, 'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const noteRef = doc(collection(db, 'patients', patientId, 'progressNotes'));
  batch.set(noteRef, {
    ...note,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  // Update patient header's daily shift indicator atomically (+ RBS snapshot if recorded)
  const patientRef = doc(db, 'patients', patientId);
  const parsedRbs = parseNumericValue(note.vitals?.rbs);
  const patientPatch: Record<string, unknown> = {
    lastProgressShiftDate: note.shiftDate || getCairoShiftDate(),
    lastProgressAt: serverTimestamp(),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  };

  if (parsedRbs !== null) {
    const existingSnap = await getDoc(patientRef);
    const prevLatest = (existingSnap.data()?.latestLabs as Record<string, unknown>) ?? {};
    patientPatch.latestLabs = { ...prevLatest, rbs: parsedRbs };
  }

  batch.update(patientRef, patientPatch);
  await batch.commit();
}

export async function updateProgressNote(
  patientId: string,
  noteId: string,
  note: Omit<ProgressNote, 'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const noteRef = doc(db, 'patients', patientId, 'progressNotes', noteId);
  batch.update(noteRef, {
    ...note,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });

  const parsedRbs = parseNumericValue(note.vitals?.rbs);
  if (parsedRbs !== null) {
    const patientRef = doc(db, 'patients', patientId);
    const existingSnap = await getDoc(patientRef);
    const prevLatest = (existingSnap.data()?.latestLabs as Record<string, unknown>) ?? {};
    batch.update(patientRef, {
      latestLabs: { ...prevLatest, rbs: parsedRbs },
      updatedBy: actorName,
      updatedAt: serverTimestamp()
    });
  }

  await batch.commit();
}

export async function deleteSubcollectionDoc(
  patientId: string,
  subcollection: 'progressNotes' | 'drugs' | 'labs' | 'hdSessions' | 'cultures' | 'imaging',
  docId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, 'patients', patientId, subcollection, docId));
}

export const deleteSubcollectionDocAdmin = deleteSubcollectionDoc;

// ============================================================================
// Subcollection 2: Drug Sheet (patients/{id}/drugs)
// ============================================================================

export function subscribeDrugs(
  patientId: string,
  onData: (drugs: DrugRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'drugs'));
  return onSnapshot(
    q,
    (snap) => {
      const list: DrugRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          dose: String(data.dose ?? ''),
          route: String(data.route ?? ''),
          frequency: String(data.frequency ?? ''),
          notes: String(data.notes ?? ''),
          status: (data.status as DrugRecord['status']) ?? 'active',
          startedAt: String(data.startedAt ?? ''),
          stoppedAt: data.stoppedAt ?? null,
          stoppedBy: data.stoppedBy ?? null,
          adjustedAt: data.adjustedAt ?? null,
          adjustedBy: data.adjustedBy ?? null,
          adjustmentNote: data.adjustmentNote ?? null,
          previousMedicationId: data.previousMedicationId ?? null,
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export type NewDrugInput = Omit<
  DrugRecord,
  | 'id'
  | 'status'
  | 'stoppedAt'
  | 'stoppedBy'
  | 'adjustedAt'
  | 'adjustedBy'
  | 'adjustmentNote'
  | 'previousMedicationId'
  | 'updatedBy'
  | 'updatedByName'
  | 'updatedAt'
  | 'createdAt'
>;

export async function addDrug(
  patientId: string,
  input: NewDrugInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await addDoc(collection(db, 'patients', patientId, 'drugs'), {
    ...input,
    status: 'active',
    stoppedAt: null,
    stoppedBy: null,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

/**
 * Same-day Typo Fix: updates the existing medication document in-place without archiving or duplicating.
 */
export async function updateDrugTypoFix(
  patientId: string,
  drugId: string,
  input: NewDrugInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'drugs', drugId), {
    ...input,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });
}

/**
 * Day 2+ Dose Adjustment (atomic writeBatch):
 * 1) Marks existing medication as "adjusted", sets stop/end date to today (Cairo), records adjustment note.
 * 2) Creates a new "active" medication entry starting today with updated dose/frequency/notes and links previousMedicationId.
 */
export async function adjustDrugDoseBatch(
  patientId: string,
  oldDrug: DrugRecord,
  nextInput: NewDrugInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const todayCairo = getCairoDateString();
  const batch = writeBatch(db);

  const summaryParts = [nextInput.dose, nextInput.route, nextInput.frequency]
    .map((v) => v.trim())
    .filter(Boolean);
  const summaryText = summaryParts.length > 0 ? summaryParts.join(' ') : nextInput.name;
  const adjustmentNote = `تم تعديل الجرعة إلى: ${summaryText}`;

  const oldRef = doc(db, 'patients', patientId, 'drugs', oldDrug.id);
  batch.update(oldRef, {
    status: 'adjusted',
    stoppedAt: todayCairo,
    stoppedBy: actorName,
    adjustedAt: todayCairo,
    adjustedBy: actorName,
    adjustmentNote,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });

  const newRef = doc(collection(db, 'patients', patientId, 'drugs'));
  batch.set(newRef, {
    ...nextInput,
    startedAt: todayCairo,
    status: 'active',
    stoppedAt: null,
    stoppedBy: null,
    adjustedAt: null,
    adjustedBy: null,
    adjustmentNote: null,
    previousMedicationId: oldDrug.id,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await batch.commit();
}

export async function stopDrug(
  patientId: string,
  drugId: string,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'drugs', drugId), {
    status: 'stopped',
    stoppedAt: getCairoDateString(),
    stoppedBy: actorName,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function resumeDrug(
  patientId: string,
  drugId: string,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'drugs', drugId), {
    status: 'active',
    stoppedAt: null,
    stoppedBy: null,
    adjustedAt: null,
    adjustedBy: null,
    adjustmentNote: null,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

// ============================================================================
// Subcollection 3: Labs, Urinalysis & Cultures (patients/{id}/labs)
// ============================================================================

export function subscribeLabs(
  patientId: string,
  onData: (labs: LabRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'labs'));
  return onSnapshot(
    q,
    (snap) => {
      const list: LabRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recordType: (data.recordType as LabRecord['recordType']) ?? 'panel',
          date: String(data.date ?? ''),
          cr: data.cr ?? '',
          urea: data.urea ?? '',
          rbs: data.rbs ?? '',
          na: data.na ?? '',
          k: data.k ?? '',
          ca: data.ca ?? '',
          po4: data.po4 ?? '',
          pth: data.pth ?? '',
          hb: data.hb ?? '',
          tlc: data.tlc ?? '',
          plt: data.plt ?? '',
          ph: data.ph ?? '',
          hco3: data.hco3 ?? '',
          pco2: data.pco2 ?? '',
          ...(data.customLabs && typeof data.customLabs === 'object'
            ? {
                customLabs: Object.fromEntries(
                  Object.entries(data.customLabs as Record<string, unknown>).map(([k, v]) => [
                    k,
                    v === null || v === undefined ? '' : String(v)
                  ])
                )
              }
            : {}),
          others: data.others ?? '',
          urineSummary: data.urineSummary ?? '',
          urineProtein: data.urineProtein ?? '',
          urineRbc: data.urineRbc ?? '',
          urinePus: data.urinePus ?? '',
          urineCasts: data.urineCasts ?? '',
          cultureSpecimen: data.cultureSpecimen ?? '',
          cultureOrganism: data.cultureOrganism ?? '',
          cultureSensitivity: data.cultureSensitivity ?? '',
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      // Sort chronologically descending (newest first)
      list.sort((a, b) => {
        const cmp = (b.date || '').localeCompare(a.date || '');
        if (cmp !== 0) return cmp;
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

function extractLatestLabsPatch(
  input: Omit<LabRecord, 'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'>
): Record<string, number | string> {
  const latestLabs: Record<string, number | string> = { date: input.date };
  const mapNumeric = (key: string, val?: string) => {
    const parsed = parseNumericValue(val);
    if (parsed !== null) latestLabs[key] = parsed;
  };
  mapNumeric('cr', input.cr);
  mapNumeric('urea', input.urea);
  mapNumeric('rbs', input.rbs);
  mapNumeric('k', input.k);
  mapNumeric('na', input.na);
  mapNumeric('hb', input.hb);
  mapNumeric('ph', input.ph);
  mapNumeric('hco3', input.hco3);
  mapNumeric('pco2', input.pco2);
  return latestLabs;
}

export async function addLabRecord(
  patientId: string,
  input: Omit<LabRecord, 'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const labRef = doc(collection(db, 'patients', patientId, 'labs'));
  batch.set(labRef, {
    ...input,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  // Snapshot key latest labs on patient header for quick calculators pre-fill
  if (input.recordType === 'panel') {
    const latestLabs = extractLatestLabsPatch(input);
    if (Object.keys(latestLabs).length > 1) {
      const pRef = doc(db, 'patients', patientId);
      const existingSnap = await getDoc(pRef);
      const prevLatest = (existingSnap.data()?.latestLabs as Record<string, unknown>) ?? {};
      batch.update(pRef, {
        latestLabs: { ...prevLatest, ...latestLabs },
        updatedBy: actorName,
        updatedAt: serverTimestamp()
      });
    }
  }

  await batch.commit();
}

export async function updateLabRecord(
  patientId: string,
  labId: string,
  input: Omit<LabRecord, 'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const labRef = doc(db, 'patients', patientId, 'labs', labId);
  batch.update(labRef, {
    ...input,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });

  if (input.recordType === 'panel') {
    const latestLabs = extractLatestLabsPatch(input);
    if (Object.keys(latestLabs).length > 1) {
      const pRef = doc(db, 'patients', patientId);
      const existingSnap = await getDoc(pRef);
      const prevLatest = (existingSnap.data()?.latestLabs as Record<string, unknown>) ?? {};
      batch.update(pRef, {
        latestLabs: { ...prevLatest, ...latestLabs },
        updatedBy: actorName,
        updatedAt: serverTimestamp()
      });
    }
  }

  await batch.commit();
}

// ============================================================================
// Subcollection 4: Hemodialysis Sessions (patients/{id}/hdSessions)
// ============================================================================

export function subscribeHdSessions(
  patientId: string,
  onData: (sessions: HdSession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'hdSessions'));
  return onSnapshot(
    q,
    (snap) => {
      const list: HdSession[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date ?? ''),
          duration: String(data.duration ?? ''),
          uf: String(data.uf ?? ''),
          remarks: String(data.remarks ?? ''),
          totalDurationHrs:
            typeof data.totalDurationHrs === 'number' ? data.totalDurationHrs : null,
          totalUfLiters: typeof data.totalUfLiters === 'number' ? data.totalUfLiters : null,
          isoUfIncluded: Boolean(data.isoUfIncluded),
          isoUfDurationHrs:
            typeof data.isoUfDurationHrs === 'number' ? data.isoUfDurationHrs : null,
          isoUfLiters: typeof data.isoUfLiters === 'number' ? data.isoUfLiters : null,
          vascularAccessType: (data.vascularAccessType as HdSession['vascularAccessType']) ?? '',
          vascularAccessSide: (data.vascularAccessSide as HdSession['vascularAccessSide']) ?? '',
          accessInsertionDate: data.accessInsertionDate ? String(data.accessInsertionDate) : '',
          accessNotes: data.accessNotes ? String(data.accessNotes) : '',
          anticoagulation: (data.anticoagulation as HdSession['anticoagulation']) ?? '',
          anticoagulationNote: data.anticoagulationNote ? String(data.anticoagulationNote) : '',
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      list.sort((a, b) => {
        const cmp = (b.date || '').localeCompare(a.date || '');
        if (cmp !== 0) return cmp;
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export type HdSessionInput = Omit<
  HdSession,
  'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'
>;

export async function addHdSession(
  patientId: string,
  input: HdSessionInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await addDoc(collection(db, 'patients', patientId, 'hdSessions'), {
    ...input,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateHdSession(
  patientId: string,
  sessionId: string,
  input: HdSessionInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'hdSessions', sessionId), {
    ...input,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });
}

// ============================================================================
// Subcollection 5: Cultures & Sensitivity (patients/{id}/cultures)
// ============================================================================

export function subscribeCultures(
  patientId: string,
  onData: (cultures: CultureRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'cultures'));
  return onSnapshot(
    q,
    (snap) => {
      const list: CultureRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          cultureName: String(data.cultureName ?? ''),
          sampleDate: String(data.sampleDate ?? ''),
          status: (data.status as CultureRecord['status']) ?? 'pending',
          organism: String(data.organism ?? ''),
          sensitiveAntibiotics: String(data.sensitiveAntibiotics ?? ''),
          notes: String(data.notes ?? ''),
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      list.sort((a, b) => {
        const cmp = (b.sampleDate || '').localeCompare(a.sampleDate || '');
        if (cmp !== 0) return cmp;
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export type CultureInput = Omit<
  CultureRecord,
  'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'
>;

export async function addCultureRecord(
  patientId: string,
  input: CultureInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await addDoc(collection(db, 'patients', patientId, 'cultures'), {
    ...input,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateCultureRecord(
  patientId: string,
  cultureId: string,
  input: CultureInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'cultures', cultureId), {
    ...input,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });
}

// ============================================================================
// Subcollection 6: Imaging Studies (patients/{id}/imaging)
// ============================================================================

export function subscribeImagingRecords(
  patientId: string,
  onData: (studies: ImagingRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'patients', patientId, 'imaging'));
  return onSnapshot(
    q,
    (snap) => {
      const list: ImagingRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          studyType: String(data.studyType ?? ''),
          contrast: (data.contrast as ImagingRecord['contrast']) ?? '',
          date: String(data.date ?? ''),
          status: (data.status as ImagingRecord['status']) ?? 'done',
          findings: String(data.findings ?? ''),
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
          updatedAt: data.updatedAt ?? null,
          createdAt: data.createdAt ?? null
        };
      });
      list.sort((a, b) => {
        const cmp = (b.date || '').localeCompare(a.date || '');
        if (cmp !== 0) return cmp;
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export type ImagingInput = Omit<
  ImagingRecord,
  'id' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'createdAt'
>;

export async function addImagingRecord(
  patientId: string,
  input: ImagingInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await addDoc(collection(db, 'patients', patientId, 'imaging'), {
    ...input,
    updatedBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateImagingRecord(
  patientId: string,
  imagingId: string,
  input: ImagingInput,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'patients', patientId, 'imaging', imagingId), {
    ...input,
    updatedBy: actorName,
    updatedByName: actorName,
    updatedAt: serverTimestamp()
  });
}

// ============================================================================
// Consults (In-Progress ER & Other + Shift Counter + Conversion + Stats)
// ============================================================================

function mapConsultDoc(id: string, data: Record<string, unknown>): ConsultRecord {
  const vitals = (data.initialVitals as Record<string, string> | undefined) ?? {};
  return {
    id,
    consultType: (data.consultType as ConsultRecord['consultType']) ?? 'er',
    status: (data.status as ConsultRecord['status']) ?? 'in_progress',
    shiftDate: String(data.shiftDate ?? getCairoShiftDate()),
    patientName: String(data.patientName ?? ''),
    age: typeof data.age === 'number' ? data.age : null,
    sex: (data.sex as 'male' | 'female') ?? 'male',
    referringDepartment: String(data.referringDepartment ?? ''),
    complaintHpi: String(data.complaintHpi ?? ''),
    pmh: String(data.pmh ?? ''),
    provisionalDiagnosis: String(data.provisionalDiagnosis ?? ''),
    initialVitals: {
      bp: vitals.bp ?? '',
      hr: vitals.hr ?? '',
      temp: vitals.temp ?? '',
      rr: vitals.rr ?? '',
      o2Sat: vitals.o2Sat ?? '',
      ...(vitals.rbs ? { rbs: vitals.rbs } : {})
    },
    initialLabsText: String(data.initialLabsText ?? ''),
    initialCr: data.initialCr ? String(data.initialCr) : '',
    initialK: data.initialK ? String(data.initialK) : '',
    initialNa: data.initialNa ? String(data.initialNa) : '',
    initialHb: data.initialHb ? String(data.initialHb) : '',
    initialPh: data.initialPh ? String(data.initialPh) : '',
    initialHco3: data.initialHco3 ? String(data.initialHco3) : '',
    initialPco2: data.initialPco2 ? String(data.initialPco2) : '',
    notes: String(data.notes ?? ''),
    convertedPatientId: data.convertedPatientId ? String(data.convertedPatientId) : undefined,
    convertedWard: data.convertedWard ? String(data.convertedWard) : undefined,
    convertedAdmissionType: data.convertedAdmissionType as AdmissionType | undefined,
    outcome: data.outcome ? String(data.outcome) : undefined,
    finalRecommendation: data.finalRecommendation ? String(data.finalRecommendation) : undefined,
    resolvedAt: (data.resolvedAt as Timestamp | null) ?? null,
    resolvedBy: data.resolvedBy ? String(data.resolvedBy) : undefined,
    createdBy: String(data.createdBy ?? ''),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedBy: String(data.updatedBy ?? ''),
    updatedAt: (data.updatedAt as Timestamp | null) ?? null
  };
}

export function subscribeInProgressConsults(
  onData: (consults: ConsultRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'consults'), where('status', '==', 'in_progress'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapConsultDoc(d.id, d.data()));
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeShiftConsults(
  shiftDate: string,
  onData: (consults: ConsultRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(collection(db, 'consults'), where('shiftDate', '==', shiftDate));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapConsultDoc(d.id, d.data())));
    },
    (err) => onError?.(err)
  );
}

export type NewConsultInput = Omit<
  ConsultRecord,
  | 'id'
  | 'status'
  | 'convertedPatientId'
  | 'convertedWard'
  | 'convertedAdmissionType'
  | 'outcome'
  | 'finalRecommendation'
  | 'resolvedAt'
  | 'resolvedBy'
  | 'createdBy'
  | 'createdAt'
  | 'updatedBy'
  | 'updatedAt'
>;

export async function createConsult(
  input: NewConsultInput,
  actorName: string
): Promise<string> {
  const db = requireDb();
  const ref = await addDoc(collection(db, 'consults'), {
    ...input,
    status: 'in_progress',
    createdBy: actorName,
    createdAt: serverTimestamp(),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export async function updateConsultDetails(
  consultId: string,
  patch: Partial<ConsultRecord>,
  actorName: string
): Promise<void> {
  const db = requireDb();
  const { id: _ignore, ...rest } = patch as Partial<ConsultRecord> & { id?: string };
  await updateDoc(doc(db, 'consults', consultId), {
    ...rest,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

/**
 * Atomically converts an open consult into an active patient carrying over
 * demographics, HPI, PMH, diagnosis, vitals, initial labs, and notes.
 */
export async function convertConsultToPatient(
  consult: ConsultRecord,
  options: {
    ward: string;
    bedOrRoom?: string;
    admissionType: AdmissionType;
    followUpType: string;
  },
  actorName: string
): Promise<string> {
  const db = requireDb();
  const batch = writeBatch(db);
  const patientRef = doc(collection(db, 'patients'));
  const consultRef = doc(db, 'consults', consult.id);
  const todayYmd = getCairoDateString();
  const normalizedWard = normalizeWardName(options.ward) || DEFAULT_WARDS[0];
  const cleanedBedOrRoom = options.bedOrRoom ? options.bedOrRoom.trim() : '';

  // Build latestLabs snapshot if numeric values were recorded on consult
  const latestLabs: Record<string, number | string> = {};
  const addLabNum = (key: string, raw?: string) => {
    const val = parseNumericValue(raw);
    if (val !== null) latestLabs[key] = val;
  };
  addLabNum('cr', consult.initialCr);
  addLabNum('k', consult.initialK);
  addLabNum('na', consult.initialNa);
  addLabNum('hb', consult.initialHb);
  addLabNum('ph', consult.initialPh);
  addLabNum('hco3', consult.initialHco3);
  addLabNum('pco2', consult.initialPco2);

  const hasStructuredLabs = Object.keys(latestLabs).length > 0;
  if (hasStructuredLabs) {
    latestLabs.date = todayYmd;
  }

  const origin = consult.consultType === 'er' ? 'er' : 'ward_consult';

  batch.set(patientRef, {
    name: consult.patientName,
    age: consult.age,
    sex: consult.sex,
    ward: normalizedWard,
    bedOrRoom: cleanedBedOrRoom,
    admissionType: options.admissionType,
    followUpType: options.followUpType.trim() || (consult.consultType === 'er' ? 'متابعة بعد عرض الاستقبال' : `عرض من ${consult.referringDepartment || 'قسم آخر'}`),
    admissionDate: todayYmd,
    origin,
    status: 'active',
    complaintHpi: consult.complaintHpi,
    pmh: consult.pmh,
    provisionalDiagnosis: consult.provisionalDiagnosis,
    initialVitals: consult.initialVitals,
    generalExam: consult.notes ? `ملاحظات العرض المبدئي: ${consult.notes}` : '',
    localExam: '',
    ultrasoundNotes: [],
    otherRadiologyNotes: [],
    consultationsNotes: consult.referringDepartment
      ? [
          {
            id: `consult_${consult.id}`,
            date: todayYmd,
            text: `محول من عرض (${consult.consultType === 'er' ? 'الاستقبال' : consult.referringDepartment})${consult.notes ? ` — ${consult.notes}` : ''}`,
            author: actorName,
            createdAtIso: new Date().toISOString()
          }
        ]
      : [],
    ...(hasStructuredLabs ? { latestLabs } : {}),
    sourceConsultId: consult.id,
    createdBy: actorName,
    createdAt: serverTimestamp(),
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });

  // Carry over initial labs into labs subcollection if any lab info exists
  if (hasStructuredLabs || consult.initialLabsText.trim()) {
    const labRef = doc(collection(db, 'patients', patientRef.id, 'labs'));
    batch.set(labRef, {
      recordType: 'panel',
      date: todayYmd,
      cr: consult.initialCr ?? '',
      k: consult.initialK ?? '',
      na: consult.initialNa ?? '',
      hb: consult.initialHb ?? '',
      ph: consult.initialPh ?? '',
      hco3: consult.initialHco3 ?? '',
      pco2: consult.initialPco2 ?? '',
      others: consult.initialLabsText.trim(),
      updatedBy: actorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  // Mark consult as converted (retaining its original shiftDate for shift/monthly stats)
  batch.update(consultRef, {
    status: 'converted',
    convertedPatientId: patientRef.id,
    convertedWard: normalizedWard,
    convertedAdmissionType: options.admissionType,
    resolvedAt: serverTimestamp(),
    resolvedBy: actorName,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });

  await batch.commit();
  return patientRef.id;
}

export async function closeConsultOneTime(
  consultId: string,
  outcome: string,
  finalRecommendation: string,
  actorName: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'consults', consultId), {
    status: 'closed',
    outcome: outcome.trim(),
    finalRecommendation: finalRecommendation.trim(),
    resolvedAt: serverTimestamp(),
    resolvedBy: actorName,
    updatedBy: actorName,
    updatedAt: serverTimestamp()
  });
}

export async function hardDeleteConsultAdmin(consultId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, 'consults', consultId));
}

// ============================================================================
// Monthly Statistics Query
// ============================================================================

export async function fetchConsultsForMonth(yearMonth: string): Promise<ConsultRecord[]> {
  const db = requireDb();
  const start = `${yearMonth}-01`;
  const end = `${yearMonth}-31`;
  const q = query(
    collection(db, 'consults'),
    where('shiftDate', '>=', start),
    where('shiftDate', '<=', end)
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => mapConsultDoc(d.id, d.data()));
  list.sort((a, b) => b.shiftDate.localeCompare(a.shiftDate));
  return list;
}

export async function fetchPatientsForMonth(yearMonth: string): Promise<Patient[]> {
  const db = requireDb();
  const start = `${yearMonth}-01`;
  const end = `${yearMonth}-31`;
  const q = query(
    collection(db, 'patients'),
    where('admissionDate', '>=', start),
    where('admissionDate', '<=', end)
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => mapPatientDoc(d.id, d.data()));
  list.sort((a, b) => b.admissionDate.localeCompare(a.admissionDate));
  return list;
}

// ============================================================================
// Admin Full JSON Backup Export (Patients + All Subcollections + Consults + Settings)
// ============================================================================

function serializeFirestoreValue(val: unknown): unknown {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeFirestoreValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

export async function exportFullDepartmentBackup(): Promise<Record<string, unknown>> {
  const db = requireDb();
  const [patientsSnap, consultsSnap, settingsSnap, usersSnap] = await Promise.all([
    getDocs(collection(db, 'patients')),
    getDocs(collection(db, 'consults')),
    getDoc(doc(db, 'settings', 'department')),
    getDocs(collection(db, 'users'))
  ]);

  const activePatients: Record<string, unknown>[] = [];
  const archivedPatients: Record<string, unknown>[] = [];

  for (const pDoc of patientsSnap.docs) {
    const [progressSnap, drugsSnap, labsSnap, hdSnap, culturesSnap, imagingSnap] = await Promise.all([
      getDocs(collection(db, 'patients', pDoc.id, 'progressNotes')),
      getDocs(collection(db, 'patients', pDoc.id, 'drugs')),
      getDocs(collection(db, 'patients', pDoc.id, 'labs')),
      getDocs(collection(db, 'patients', pDoc.id, 'hdSessions')),
      getDocs(collection(db, 'patients', pDoc.id, 'cultures')),
      getDocs(collection(db, 'patients', pDoc.id, 'imaging'))
    ]);

    const patientPayload = {
      id: pDoc.id,
      ...(serializeFirestoreValue(pDoc.data()) as Record<string, unknown>),
      subcollections: {
        progressNotes: progressSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        })),
        drugs: drugsSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        })),
        labs: labsSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        })),
        hdSessions: hdSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        })),
        cultures: culturesSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        })),
        imaging: imagingSnap.docs.map((d) => ({
          id: d.id,
          ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
        }))
      }
    };

    if (pDoc.data().status === 'archived') {
      archivedPatients.push(patientPayload);
    } else {
      activePatients.push(patientPayload);
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    department: 'قسم الكلى مستشفى المحلة العام',
    version: '1.0',
    settings: settingsSnap.exists() ? serializeFirestoreValue(settingsSnap.data()) : null,
    users: usersSnap.docs.map((d) => ({
      uid: d.id,
      ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
    })),
    counts: {
      activePatients: activePatients.length,
      archivedPatients: archivedPatients.length,
      consults: consultsSnap.size
    },
    activePatients,
    archivedPatients,
    consults: consultsSnap.docs.map((d) => ({
      id: d.id,
      ...(serializeFirestoreValue(d.data()) as Record<string, unknown>)
    }))
  };
}
