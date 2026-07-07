// hooks/useSasaran.js — Sasaran (Sekolah) mutation hooks
import { useDataWarehouse } from '../context/DataWarehouse';

/**
 * Provides Sasaran CRUD operations.
 * Returns: { addSekolah, updateSekolah, deleteSekolah }
 */
export function useSasaran() {
  const { addSekolah, updateSekolah, deleteSekolah } = useDataWarehouse();
  return { addSekolah, updateSekolah, deleteSekolah };
}
