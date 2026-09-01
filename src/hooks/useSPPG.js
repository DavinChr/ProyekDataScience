// Hook untuk operasi mutasi CRUD data unit SPPG (tambah, perbarui, hapus)

import { useDataWarehouse } from '../context/DataWarehouse';

export function useSPPG() {
  const { addSPPG, updateSPPG, deleteSPPG } = useDataWarehouse();
  return { addSPPG, updateSPPG, deleteSPPG };
}
