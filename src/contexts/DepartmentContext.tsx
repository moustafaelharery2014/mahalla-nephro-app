import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_WARDS } from '../utils/constants';
import { subscribeDepartmentSettings } from '../services/firestoreService';
import { getCairoShiftDate } from '../utils/cairoTime';
import { useAuth } from './AuthContext';

interface DepartmentContextValue {
  wards: string[];
  currentShiftDate: string;
}

const DepartmentContext = createContext<DepartmentContextValue>({
  wards: DEFAULT_WARDS,
  currentShiftDate: getCairoShiftDate()
});

export const DepartmentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isApproved } = useAuth();
  const [wards, setWards] = useState<string[]>(DEFAULT_WARDS);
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
      return;
    }
    const unsub = subscribeDepartmentSettings((settings) => {
      setWards(settings.wards);
    });
    return () => unsub();
  }, [isApproved]);

  return (
    <DepartmentContext.Provider value={{ wards, currentShiftDate }}>
      {children}
    </DepartmentContext.Provider>
  );
};

export function useDepartment(): DepartmentContextValue {
  return useContext(DepartmentContext);
}
