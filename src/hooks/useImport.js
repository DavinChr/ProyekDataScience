// Hook untuk memicu operasi impor data Excel ke database serta ekspor file spreadsheet (.xlsx / .csv)

import { useDataWarehouse } from '../context/DataWarehouse';

export function useImport() {
  const { importExcelToDb, exportToExcel, exportToCSV, exporting } = useDataWarehouse();
  return { importExcelToDb, exportToExcel, exportToCSV, exporting };
}
