import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  User
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { UserProfile } from '../types';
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
  const [profile, setProfile] = useState<UserProfile | null>(null);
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
        setLoading(false);
        return;
      }

      setLoading(true);
      const userRef = doc(dbInstance, 'users', user.uid);
      unsubscribeProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setProfile({
              uid: data.uid ?? user.uid,
              displayName: data.displayName ?? '',
              username: data.username ?? '',
              role: data.role ?? 'member',
              status: data.status ?? 'pending',
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null
            });
          } else {
            setProfile(null);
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
      await setDoc(doc(requireDb(), 'users', cred.user.uid), {
        uid: cred.user.uid,
        displayName: cleanName,
        username: normalizedUsername,
        role: 'member',
        status: 'pending',
        createdAt: serverTimestamp()
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      throw new Error(translateAuthError(code));
    }
  };

  const signOut = async () => {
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
