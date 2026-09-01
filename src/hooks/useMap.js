// Hook untuk mengakses layer GIS peta interaktif (FSVA, layer titik) dan entitas yang dipilih pengguna

import { useDataWarehouse } from '../context/DataWarehouse';

export function useMap() {
  const {
    circlesData, fsvaData,
    selectedEntity, setSelectedEntity, clearSelected,
    theme, toggleTheme,
  } = useDataWarehouse();

  return {
    circlesData, fsvaData,
    selectedEntity, setSelectedEntity, clearSelected,
    theme, toggleTheme,
  };
}
