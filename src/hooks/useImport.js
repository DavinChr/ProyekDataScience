// hooks/useImport.js — Excel import & export operations
import { useDataWarehouse } from '../context/DataWarehouse';

/**
 * Provides Excel import/export operations.
 *
 * Returns:
 *  - importExcelToDb(file): Promise
 *  - exportToExcel(): Promise
 *  - exportToCSV(): void (legacy CSV fallback)
 *  - exporting: boolean (loading state during export)
 */
export function useImport() {
  const { importExcelToDb, exportToExcel, exportToCSV, exporting } = useDataWarehouse();
  return { importExcelToDb, exportToExcel, exportToCSV, exporting };
}
