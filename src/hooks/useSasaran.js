
// Hook untuk operasi mutasi CRUD data sasaran sekolah penerima manfaat (tambah, perbarui, hapus)

import { useDataWarehouse } from '../context/DataWarehouse';

export function useSasaran() {
  const { addSekolah, updateSekolah, deleteSekolah } = useDataWarehouse();
  return { addSekolah, updateSekolah, deleteSekolah };
}
