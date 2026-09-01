// Hook untuk mengakses data analitik dashboard, metrik KPI, dan pemantauan beban SPPG

import { useDataWarehouse } from '../context/DataWarehouse';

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
