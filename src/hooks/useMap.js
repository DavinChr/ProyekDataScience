// hooks/useMap.js — GIS layer data for map components
import { useDataWarehouse } from '../context/DataWarehouse';

/**
 * Provides GIS data layers and map UI state.
 *
 * Returns:
 *  - circlesData, fsvaData
 *  - selectedEntity, setSelectedEntity, clearSelected
 *  - theme, toggleTheme
 */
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
