import { waitForPendingWrites } from 'firebase/firestore';
import { db } from '../services/firebase';

export type SyncToastVariant = 'offline_queued' | 'synced' | 'error';

export interface SyncToastMessage {
  id: number;
  variant: SyncToastVariant;
  text: string;
}

export interface CommitOfflineSafeOptions {
  timeoutMs?: number;
  silentToast?: boolean;
}

export interface CommitOfflineSafeResult {
  synced: boolean;
  queuedOffline: boolean;
}

type ToastListener = (toast: SyncToastMessage) => void;

const toastListeners = new Set<ToastListener>();
let toastSeq = 0;
let pendingOfflineWritesCount = 0;

export function subscribeSyncToasts(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function emitSyncToast(variant: SyncToastVariant, text: string): void {
  const msg: SyncToastMessage = { id: ++toastSeq, variant, text };
  toastListeners.forEach((fn) => fn(msg));
}

export function hasPendingOfflineWrites(): boolean {
  return pendingOfflineWritesCount > 0;
}

export function resetPendingOfflineWrites(): void {
  pendingOfflineWritesCount = 0;
}

function translateWriteError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'permission-denied') {
    return 'تعذر حفظ التعديل: ليس لديك صلاحية لهذه العملية (permission-denied).';
  }
  if (code === 'unauthenticated') {
    return 'انتهت جلسة تسجيل الدخول — يرجى إعادة تسجيل الدخول لحفظ التعديلات.';
  }
  return 'تعذر مزامنة أحد التعديلات مع السيرفر. يرجى المراجعة والمحاولة مرة أخرى.';
}

/**
 * Offline-first safe write wrapper:
 * - Always attaches a background `.catch()` so genuine errors (e.g. permission-denied)
 *   are surfaced via a toast even after the modal has already closed.
 * - If offline (`!navigator.onLine`), waits ~150ms for IndexedDB enqueue and resolves
 *   immediately with `{ synced: false, queuedOffline: true }` so UI never hangs.
 * - If online, races `writePromise` against `timeoutMs` (default 1800ms):
 *   fast writes return `{ synced: true }`; slow connections resolve cleanly with
 *   `{ synced: false, queuedOffline: true }` while Firestore finishes syncing in background.
 */
export async function commitOfflineSafe(
  writePromise: Promise<unknown>,
  options: CommitOfflineSafeOptions = {}
): Promise<CommitOfflineSafeResult> {
  const { timeoutMs = 1800, silentToast = false } = options;

  let settled = false;
  let resolvedAsQueued = false;

  const trackedPromise = writePromise
    .then(() => {
      settled = true;
      if (resolvedAsQueued && pendingOfflineWritesCount > 0) {
        pendingOfflineWritesCount = Math.max(0, pendingOfflineWritesCount - 1);
      }
      return { synced: true, queuedOffline: false } as CommitOfflineSafeResult;
    })
    .catch((err) => {
      settled = true;
      if (resolvedAsQueued) {
        pendingOfflineWritesCount = Math.max(0, pendingOfflineWritesCount - 1);
        // Surface genuine failure upon background sync
        emitSyncToast('error', translateWriteError(err));
        return { synced: false, queuedOffline: false } as CommitOfflineSafeResult;
      }
      throw err;
    });

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const raceDelayMs = isOffline ? 150 : timeoutMs;

  const timerResult = new Promise<CommitOfflineSafeResult>((resolve) => {
    window.setTimeout(() => {
      if (!settled) {
        resolvedAsQueued = true;
        pendingOfflineWritesCount += 1;
        if (!silentToast) {
          emitSyncToast(
            'offline_queued',
            'تم الحفظ على الجهاز — سيُرفع تلقائياً عند توفر الإنترنت'
          );
        }
        resolve({ synced: false, queuedOffline: true });
      }
    }, raceDelayMs);
  });

  return Promise.race([trackedPromise, timerResult]);
}

/**
 * Called when the browser transitions back online.
 * If any writes were queued offline during this session, awaits Firestore's
 * `waitForPendingWrites(db)` and notifies the doctor once cloud sync completes.
 */
export async function syncPendingWritesOnReconnect(): Promise<void> {
  if (!db) return;
  if (pendingOfflineWritesCount <= 0) return;
  try {
    await waitForPendingWrites(db);
    pendingOfflineWritesCount = 0;
    emitSyncToast('synced', 'تم رفع ومزامنة التعديلات مع السيرفر بنجاح');
  } catch {
    // Individual write `.catch()` handlers will report specific errors if any failed
  }
}
