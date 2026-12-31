import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_WARDS } from '../utils/constants';
import {
  subscribeActivePatients,
  subscribeDepartmentSettings
} from '../services/firestoreService';
import { getCairoShiftDate } from '../utils/cairoTime';
import { mergeWardLists } from '../utils/wards';
import { useAuth } from './AuthContext';

interface DepartmentContextValue {
  /** Permanent configured wards from settings/department */
  wards: string[];
  /** Unique ward names currently in use by active patients */
  activePatientWards: string[];
  /** Union of configured department wards + unique active patient wards */
  availableWards: string[];
  currentShiftDate: string;
}

const DepartmentContext = createContext<DepartmentContextValue>({
  wards: DEFAULT_WARDS,
  activePatientWards: [],
  availableWards: DEFAULT_WARDS,
  currentShiftDate: getCairoShiftDate()
});

export const DepartmentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isApproved } = useAuth();
  const [wards, setWards] = useState<string[]>(DEFAULT_WARDS);
  const [activePatientWards, setActivePatientWards] = useState<string[]>([]);
  const [currentShiftDate, setCurrentShiftDate] = useState<string>(() => getCairoShiftDate());

  useEffect(() => {
    // Keep Cairo 8:00 AM shift date automatically refreshed every 60 seconds
    const timer = window.setInterval(() => {
      const next = getCairoShiftDate();
      setCurrentShiftDate((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isApproved) {
      setWards(DEFAULT_WARDS);
      setActivePatientWards([]);
      return;
    }
    const unsubSettings = subscribeDepartmentSettings((settings) => {
      setWards(mergeWardLists(settings.wards));
    });
    const unsubActivePatients = subscribeActivePatients((patients) => {
      setActivePatientWards(mergeWardLists(patients.map((p) => p.ward)));
    });
    return () => {
      unsubSettings();
      unsubActivePatients();
    };
  }, [isApproved]);

  const availableWards = useMemo(
    () => mergeWardLists(wards, activePatientWards),
    [wards, activePatientWards]
  );

  return (
    <DepartmentContext.Provider
      value={{ wards, activePatientWards, availableWards, currentShiftDate }}
    >
      {children}
    </DepartmentContext.Provider>
  );
};

export function useDepartment(): DepartmentContextValue {
  return useContext(DepartmentContext);
}
