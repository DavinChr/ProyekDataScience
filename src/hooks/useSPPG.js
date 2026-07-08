// hooks/useSPPG.js — SPPG mutation hooks (add, update, delete)
import { useCallback } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';

/**
 * Provides SPPG CRUD operations.
 * Reads addSPPG, updateSPPG, deleteSPPG from DataWarehouse (which calls the API
 * and handles toast notifications + data refresh).
 *
 * Returns: { addSPPG, updateSPPG, deleteSPPG }
 */
export function useSPPG() {
  const { addSPPG, updateSPPG, deleteSPPG } = useDataWarehouse();
  return { addSPPG, updateSPPG, deleteSPPG };
}
