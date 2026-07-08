// hooks/useDashboard.js — Data, KPIs, and loading state
import { useDataWarehouse } from '../context/DataWarehouse';

/**
 * Provides read-only dashboard data + fetch control.
 *
 * Returns:
 *  - loading, dbError
 *  - refetch
 *  - sppgData, sekolahData, relationsData
 *  - metrikSPPG, outlierData, jarakOptimalData
 *  - kpis, sppgBebanMap, getSPPGSisaKapasitas
 *  - dataVersion, lastMutationEvent
 */
export function useDashboard() {
  const {
    loading, dbError, refetch,
    sppgData, sekolahData, relationsData,
    metrikSPPG, outlierData, jarakOptimalData,
    kpis, sppgBebanMap, getSPPGSisaKapasitas,
    dataVersion, lastMutationEvent,
  } = useDataWarehouse();

  return {
    loading, dbError, refetch,
    sppgData, sekolahData, relationsData,
    metrikSPPG, outlierData, jarakOptimalData,
    kpis, sppgBebanMap, getSPPGSisaKapasitas,
    dataVersion, lastMutationEvent,
  };
}
