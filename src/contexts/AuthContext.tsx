import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  User
} from 'firebase/auth';
import {
  doc,
  getDocFromCache,
  onSnapshot,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { UserProfile, UserRole, UserStatus } from '../types';
import {
  auth,
  db,
  isFirebaseConfigured,
  normalizeUsername,
  requireAuth,
  requireDb,
  usernameToInternalEmail,
  validateUsername
} from '../services/firebase';
import { commitOfflineSafe, resetPendingOfflineWrites } from '../utils/offlineWrite';

const AUTH_PROFILE_CACHE_KEY = 'mahalla_nephro_auth_profile_v1';

interface CachedProfileSnapshot {
  uid: string;
  displayName: string;
  username: string;
  role: UserRole;
  status: UserStatus;
}

function readCachedProfile(expectedUid?: string): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(AUTH_PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedProfileSnapshot>;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    if (expectedUid && parsed.uid !== expectedUid) return null;
    if (parsed.status === 'disabled' || parsed.status === 'rejected') return null;
    return {
      uid: parsed.uid,
      displayName: String(parsed.displayName ?? ''),
      username: String(parsed.username ?? ''),
      role: (parsed.role as UserRole) ?? 'member',
      status: (parsed.status as UserStatus) ?? 'pending',
      createdAt: null,
      updatedAt: null
    };
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: UserProfile | null): void {
  try {
    if (!profile || profile.status === 'disabled' || profile.status === 'rejected') {
      window.localStorage.removeItem(AUTH_PROFILE_CACHE_KEY);
      return;
    }
    const payload: CachedProfileSnapshot = {
      uid: profile.uid,
      displayName: profile.displayName,
      username: profile.username,
      role: profile.role,
      status: profile.status
    };
    window.localStorage.setItem(AUTH_PROFILE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy-mode errors
  }
}

export function clearAllAuthAndDepartmentCaches(): void {
  try {
    window.localStorage.removeItem(AUTH_PROFILE_CACHE_KEY);
    window.localStorage.removeItem('mahalla_nephro_dept_wards_v1');
  } catch {
    // Ignore storage errors
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isApproved: boolean;
  isAdmin: boolean;
  signInWithUsername: (username: string, password: string) => Promise<void>;
  signUpWithUsername: (displayName: string, username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function translateAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'اسم المستخدم أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'اسم المستخدم مسجل بالفعل. يرجى اختيار اسم مستخدم آخر أو تسجيل الدخول.';
    case 'auth/weak-password':
      return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
    case 'auth/too-many-requests':
      return 'تم تكرار المحاولات كثيراً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالشبكة. تأكد من اتصالك بالإنترنت وحاول مجدداً.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب من قِبل إدارة القسم.';
    default:
      return 'تعذر إتمام العملية. يرجى المحاولة مرة أخرى.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(() => readCachedProfile());
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    const authInstance = auth;
    const dbInstance = db;

    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(authInstance, (user) => {
      setFirebaseUser(user);
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (!user) {
        setProfile(null);
        clearAllAuthAndDepartmentCaches();
        resetPendingOfflineWrites();
        setLoading(false);
        return;
      }

      const userRef = doc(dbInstance, 'users', user.uid);

      // Instant boot (<200ms): bootstrap immediately from localStorage cache if available
      const cached = readCachedProfile(user.uid);
      if (cached) {
        setProfile(cached);
        setLoading(false);
      } else {
        // Secondary instant fallback: try IndexedDB cache before waiting on server
        getDocFromCache(userRef)
          .then((cacheSnap) => {
            if (cacheSnap.exists()) {
              const data = cacheSnap.data();
              const resolved: UserProfile = {
                uid: data.uid ?? user.uid,
                displayName: data.displayName ?? '',
                username: data.username ?? '',
                role: (data.role as UserRole) ?? 'member',
                status: (data.status as UserStatus) ?? 'pending',
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null
              };
              setProfile(resolved);
              writeCachedProfile(resolved);
              setLoading(false);
            }
          })
          .catch(() => {
            // Cache miss on fresh device; live onSnapshot below will resolve
          });
      }

      // Silently verify & stay synced with the user's own profile in the background
      unsubscribeProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            const liveProfile: UserProfile = {
              uid: data.uid ?? user.uid,
              displayName: data.displayName ?? '',
              username: data.username ?? '',
              role: (data.role as UserRole) ?? 'member',
              status: (data.status as UserStatus) ?? 'pending',
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null
            };
            setProfile(liveProfile);
            // Immediately clear local cache if account was disabled or rejected
            if (liveProfile.status === 'disabled' || liveProfile.status === 'rejected') {
              clearAllAuthAndDepartmentCaches();
            } else {
              writeCachedProfile(liveProfile);
            }
          } else {
            // Account deleted/revoked from Firestore
            setProfile(null);
            clearAllAuthAndDepartmentCaches();
          }
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signInWithUsername = async (username: string, password: string) => {
    const usernameErr = validateUsername(username);
    if (usernameErr) throw new Error(usernameErr);
    if (!password || password.length < 6) {
      throw new Error('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
    }

    try {
      const email = usernameToInternalEmail(username);
      await signInWithEmailAndPassword(requireAuth(), email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      throw new Error(translateAuthError(code));
    }
  };

  const signUpWithUsername = async (displayName: string, username: string, password: string) => {
    const cleanName = displayName.trim();
    if (cleanName.length < 3) {
      throw new Error('يرجى إدخال الاسم الطبي بشكل صحيح (مثال: د. محمد سالم).');
    }
    const usernameErr = validateUsername(username);
    if (usernameErr) throw new Error(usernameErr);
    if (!password || password.length < 6) {
      throw new Error('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
    }

    const normalizedUsername = normalizeUsername(username);
    const email = usernameToInternalEmail(normalizedUsername);

    try {
      const cred = await createUserWithEmailAndPassword(requireAuth(), email, password);
      await commitOfflineSafe(
        setDoc(doc(requireDb(), 'users', cred.user.uid), {
          uid: cred.user.uid,
          displayName: cleanName,
          username: normalizedUsername,
          role: 'member',
          status: 'pending',
          createdAt: serverTimestamp()
        }),
        { silentToast: true }
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      throw new Error(translateAuthError(code));
    }
  };

  const signOut = async () => {
    clearAllAuthAndDepartmentCaches();
    resetPendingOfflineWrites();
    if (!auth) return;
    await firebaseSignOut(auth);
  };

  const isApproved = profile?.status === 'approved';
  const isAdmin = profile?.status === 'approved' && profile?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        isApproved,
        isAdmin,
        signInWithUsername,
        signUpWithUsername,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
