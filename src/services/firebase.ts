import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore
} from 'firebase/firestore';

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID'
] as const;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined
};

export const missingFirebaseEnvVars: string[] = REQUIRED_FIREBASE_ENV_KEYS.filter((key) => {
  const val = import.meta.env[key];
  return !val || String(val).trim() === '';
});

export const isFirebaseConfigured = missingFirebaseEnvVars.length === 0;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    });
  } catch {
    // Fallback if Firestore was already initialized (e.g., HMR) or IndexedDB unavailable
    db = getFirestore(app);
  }
}

export { app, auth, db };

export function requireDb(): Firestore {
  if (!db) {
    throw new Error('لم يتم تهيئة قاعدة البيانات Firebase بعد.');
  }
  return db;
}

export function requireAuth(): Auth {
  if (!auth) {
    throw new Error('لم يتم تهيئة نظام المصادقة Firebase بعد.');
  }
  return auth;
}

export const INTERNAL_AUTH_DOMAIN = 'mahalla-nephro.local';

/**
 * Normalizes a doctor's username and maps it internally to Firebase Email/Password format.
 * Users never see or enter a real email address.
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsername(username: string): string | null {
  const normalized = normalizeUsername(username);
  if (normalized.length < 3) {
    return 'اسم المستخدم يجب أن يكون 3 أحرف إنجليزية أو أرقام على الأقل.';
  }
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return 'اسم المستخدم يجب أن يحتوي على حروف إنجليزية وأرقام وشرطة سفلية (_) فقط بدون مسافات.';
  }
  return null;
}

export function usernameToInternalEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_AUTH_DOMAIN}`;
}
