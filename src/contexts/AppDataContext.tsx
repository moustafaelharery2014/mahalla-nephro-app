import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import { ConsultRecord, Patient, UserProfile } from '../types';
import { DEFAULT_WARDS } from '../utils/constants';
import {
  fetchArchivedPatientsPage,
  fetchConsultsForMonth,
  fetchDepartmentSettingsOnce,
  fetchPatientsForMonth,
  subscribeActivePatients,
  subscribeAllUsers,
  subscribeInProgressConsults,
  subscribeShiftConsults
} from '../services/firestoreService';
import { getCairoShiftDate } from '../utils/cairoTime';
import { mergeWardLists } from '../utils/wards';
import { useAuth } from './AuthContext';

export interface MonthlyStatsEntry {
  consults: ConsultRecord[];
  patients: Patient[];
}

interface AppDataContextValue {
  // Department wards (loaded ONCE via getDoc on login, updated locally on admin save)
  wards: string[];
  activePatientWards: string[];
  availableWards: string[];
  setWardsLocally: (nextWards: string[]) => void;
  refreshDepartmentSettings: () => Promise<void>;

  // Cairo 8:00 AM shift date
  currentShiftDate: string;

  // Top-level real-time streams (mounted ONCE while authenticated & approved)
  activePatients: Patient[];
  activePatientsLoading: boolean;
  inProgressConsults: ConsultRecord[];
  inProgressConsultsLoading: boolean;
  todayShiftConsults: ConsultRecord[];

  // Admin-only real-time users stream (NEVER mounted for regular doctors)
  allUsers: UserProfile[];
  pendingUsers: UserProfile[];
  usersLoading: boolean;

  // Session-cached Archive (on-demand getDocs, limit 25, 0 reads on tab re-entry)
  archivePatients: Patient[];
  archiveHasMore: boolean;
  archiveLoaded: boolean;
  archiveLoading: boolean;
  archiveLoadingMore: boolean;
  ensureArchiveLoaded: () => Promise<void>;
  refreshArchive: () => Promise<void>;
  loadMoreArchive: () => Promise<void>;
  removeArchivedPatientLocally: (patientId: string) => void;
  invalidateArchiveCache: () => void;

  // Session-cached Monthly Statistics (on-demand getDocs per selected month)
  statsCache: Record<string, MonthlyStatsEntry>;
  statsLoadingMonth: string | null;
  ensureMonthStatsLoaded: (yearMonth: string, forceRefresh?: boolean) => Promise<void>;
}

const DEPT_WARDS_CACHE_KEY = 'mahalla_nephro_dept_wards_v1';

function readCachedWards(): string[] {
  try {
    const raw = window.localStorage.getItem(DEPT_WARDS_CACHE_KEY);
    if (!raw) return DEFAULT_WARDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = mergeWardLists(parsed.filter((v): v is string => typeof v === 'string'));
      return cleaned.length > 0 ? cleaned : DEFAULT_WARDS;
    }
    return DEFAULT_WARDS;
  } catch {
    return DEFAULT_WARDS;
  }
}

function writeCachedWards(wards: string[]): void {
  try {
    window.localStorage.setItem(DEPT_WARDS_CACHE_KEY, JSON.stringify(wards));
  } catch {
    // Ignore storage quota errors
  }
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isApproved, isAdmin } = useAuth();

  // Cairo 8:00 AM shift date (checks every 60s, updates only when date rolls over)
  const [currentShiftDate, setCurrentShiftDate] = useState<string>(() => getCairoShiftDate());

  // Instant cached settings/department wards (bootstrapped from localStorage, refreshed once via getDoc)
  const [wards, setWards] = useState<string[]>(() => readCachedWards());

  // Core top-level real-time data (zero churn across tab switches)
  const [activePatients, setActivePatients] = useState<Patient[]>([]);
  const [activePatientsLoading, setActivePatientsLoading] = useState<boolean>(true);
  const [inProgressConsults, setInProgressConsults] = useState<ConsultRecord[]>([]);
  const [inProgressConsultsLoading, setInProgressConsultsLoading] = useState<boolean>(true);
  const [todayShiftConsults, setTodayShiftConsults] = useState<ConsultRecord[]>([]);

  // Admin-only real-time users stream
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);

  // Session-cached Archive state (on-demand getDocs only)
  const [archivePatients, setArchivePatients] = useState<Patient[]>([]);
  const [archiveLastDoc, setArchiveLastDoc] = useState<DocumentSnapshot | null>(null);
  const [archiveHasMore, setArchiveHasMore] = useState<boolean>(false);
  const [archiveLoaded, setArchiveLoaded] = useState<boolean>(false);
  const [archiveLoading, setArchiveLoading] = useState<boolean>(false);
  const [archiveLoadingMore, setArchiveLoadingMore] = useState<boolean>(false);
  const archiveFetchInFlightRef = useRef(false);

  // Session-cached Monthly Statistics state (on-demand getDocs per month)
  const [statsCache, setStatsCache] = useState<Record<string, MonthlyStatsEntry>>({});
  const [statsLoadingMonth, setStatsLoadingMonth] = useState<string | null>(null);
  const statsCacheRef = useRef<Record<string, MonthlyStatsEntry>>({});
  statsCacheRef.current = statsCache;

  // Keep Cairo 8:00 AM shift date updated automatically
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getCairoShiftDate();
      setCurrentShiftDate((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // 1) One-time getDoc for settings/department on login (NO onSnapshot)
  const refreshDepartmentSettings = useCallback(async () => {
    const settings = await fetchDepartmentSettingsOnce();
    const cleaned = mergeWardLists(settings.wards);
    const finalWards = cleaned.length > 0 ? cleaned : DEFAULT_WARDS;
    setWards(finalWards);
    writeCachedWards(finalWards);
  }, []);

  const setWardsLocally = useCallback((nextWards: string[]) => {
    const cleaned = mergeWardLists(nextWards);
    const finalWards = cleaned.length > 0 ? cleaned : DEFAULT_WARDS;
    setWards(finalWards);
    writeCachedWards(finalWards);
  }, []);

  useEffect(() => {
    if (!isApproved) {
      // Clear all state & session caches on sign-out / unapproved
      setWards(DEFAULT_WARDS);
      setActivePatients([]);
      setActivePatientsLoading(false);
      setInProgressConsults([]);
      setInProgressConsultsLoading(false);
      setTodayShiftConsults([]);
      setArchivePatients([]);
      setArchiveLastDoc(null);
      setArchiveHasMore(false);
      setArchiveLoaded(false);
      setStatsCache({});
      return;
    }

    let cancelled = false;
    // Immediately bootstrap from localStorage while silently refreshing from Firestore
    setWards(readCachedWards());
    fetchDepartmentSettingsOnce().then((settings) => {
      if (!cancelled) {
        const cleaned = mergeWardLists(settings.wards);
        const finalWards = cleaned.length > 0 ? cleaned : DEFAULT_WARDS;
        setWards(finalWards);
        writeCachedWards(finalWards);
      }
    });

    // Core Listener #1: Active patients ONLY (never archived)
    setActivePatientsLoading(true);
    const unsubPatients = subscribeActivePatients(
      (list) => {
        setActivePatients(list);
        setActivePatientsLoading(false);
      },
      () => setActivePatientsLoading(false)
    );

    // Core Listener #2: In-progress consults ONLY
    setInProgressConsultsLoading(true);
    const unsubConsults = subscribeInProgressConsults(
      (list) => {
        setInProgressConsults(list);
        setInProgressConsultsLoading(false);
      },
      () => setInProgressConsultsLoading(false)
    );

    return () => {
      cancelled = true;
      unsubPatients();
      unsubConsults();
    };
  }, [isApproved]);

  // Core Listener #3: Today's Cairo 8AM shift consults ONLY (re-attaches once every 24h)
  useEffect(() => {
    if (!isApproved) {
      setTodayShiftConsults([]);
      return;
    }
    const unsubShift = subscribeShiftConsults(currentShiftDate, (list) => {
      setTodayShiftConsults(list);
    });
    return () => unsubShift();
  }, [isApproved, currentShiftDate]);

  // Core Listener #4 (ADMIN ONLY): users collection — NEVER mounted for regular doctors
  useEffect(() => {
    if (!isAdmin) {
      setAllUsers([]);
      setUsersLoading(false);
      return;
    }
    setUsersLoading(true);
    const unsubUsers = subscribeAllUsers(
      (list) => {
        setAllUsers(list);
        setUsersLoading(false);
      },
      () => setUsersLoading(false)
    );
    return () => unsubUsers();
  }, [isAdmin]);

  // On-demand paginated Archive loader (25 per page, cached in memory for session)
  const refreshArchive = useCallback(async () => {
    if (archiveFetchInFlightRef.current) return;
    archiveFetchInFlightRef.current = true;
    setArchiveLoading(true);
    try {
      const res = await fetchArchivedPatientsPage(null, 25);
      setArchivePatients(res.patients);
      setArchiveLastDoc(res.lastDoc);
      setArchiveHasMore(res.hasMore);
      setArchiveLoaded(true);
    } finally {
      setArchiveLoading(false);
      archiveFetchInFlightRef.current = false;
    }
  }, []);

  const ensureArchiveLoaded = useCallback(async () => {
    if (archiveLoaded || archiveFetchInFlightRef.current) return;
    await refreshArchive();
  }, [archiveLoaded, refreshArchive]);

  const loadMoreArchive = useCallback(async () => {
    if (!archiveHasMore || archiveLoadingMore || archiveFetchInFlightRef.current) return;
    archiveFetchInFlightRef.current = true;
    setArchiveLoadingMore(true);
    try {
      const res = await fetchArchivedPatientsPage(archiveLastDoc, 25);
      setArchivePatients((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const uniqueNew = res.patients.filter((p) => !seen.has(p.id));
        return [...prev, ...uniqueNew];
      });
      setArchiveLastDoc(res.lastDoc);
      setArchiveHasMore(res.hasMore);
    } finally {
      setArchiveLoadingMore(false);
      archiveFetchInFlightRef.current = false;
    }
  }, [archiveHasMore, archiveLoadingMore, archiveLastDoc]);

  const removeArchivedPatientLocally = useCallback((patientId: string) => {
    setArchivePatients((prev) => prev.filter((p) => p.id !== patientId));
  }, []);

  const invalidateArchiveCache = useCallback(() => {
    setArchiveLoaded(false);
    setArchiveLastDoc(null);
    setArchiveHasMore(false);
  }, []);

  // On-demand Monthly Statistics loader (cached per YYYY-MM in memory for session)
  const ensureMonthStatsLoaded = useCallback(
    async (yearMonth: string, forceRefresh = false) => {
      if (!forceRefresh && statsCacheRef.current[yearMonth]) {
        return;
      }
      setStatsLoadingMonth(yearMonth);
      try {
        const [consultList, patientList] = await Promise.all([
          fetchConsultsForMonth(yearMonth),
          fetchPatientsForMonth(yearMonth).catch(() => [] as Patient[])
        ]);
        setStatsCache((prev) => ({
          ...prev,
          [yearMonth]: { consults: consultList, patients: patientList }
        }));
      } finally {
        setStatsLoadingMonth((curr) => (curr === yearMonth ? null : curr));
      }
    },
    []
  );

  const activePatientWards = useMemo(
    () => mergeWardLists(activePatients.map((p) => p.ward)),
    [activePatients]
  );

  const availableWards = useMemo(
    () => mergeWardLists(wards, activePatientWards),
    [wards, activePatientWards]
  );

  const pendingUsers = useMemo(
    () => allUsers.filter((u) => u.status === 'pending'),
    [allUsers]
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      wards,
      activePatientWards,
      availableWards,
      setWardsLocally,
      refreshDepartmentSettings,
      currentShiftDate,
      activePatients,
      activePatientsLoading,
      inProgressConsults,
      inProgressConsultsLoading,
      todayShiftConsults,
      allUsers,
      pendingUsers,
      usersLoading,
      archivePatients,
      archiveHasMore,
      archiveLoaded,
      archiveLoading,
      archiveLoadingMore,
      ensureArchiveLoaded,
      refreshArchive,
      loadMoreArchive,
      removeArchivedPatientLocally,
      invalidateArchiveCache,
      statsCache,
      statsLoadingMonth,
      ensureMonthStatsLoaded
    }),
    [
      wards,
      activePatientWards,
      availableWards,
      setWardsLocally,
      refreshDepartmentSettings,
      currentShiftDate,
      activePatients,
      activePatientsLoading,
      inProgressConsults,
      inProgressConsultsLoading,
      todayShiftConsults,
      allUsers,
      pendingUsers,
      usersLoading,
      archivePatients,
      archiveHasMore,
      archiveLoaded,
      archiveLoading,
      archiveLoadingMore,
      ensureArchiveLoaded,
      refreshArchive,
      loadMoreArchive,
      removeArchivedPatientLocally,
      invalidateArchiveCache,
      statsCache,
      statsLoadingMonth,
      ensureMonthStatsLoaded
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
