import { useAppData } from './AppDataContext';

/**
 * Backwards-compatible hook delegating directly to the single top-level AppDataContext
 * so no duplicate Firestore listeners are ever created.
 */
export function useDepartment() {
  const {
    wards,
    activePatients,
    activePatientsLoading,
    activePatientWards,
    availableWards,
    currentShiftDate
  } = useAppData();

  return {
    wards,
    activePatients,
    activePatientsLoading,
    activePatientWards,
    availableWards,
    currentShiftDate
  };
}
