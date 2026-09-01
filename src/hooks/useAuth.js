// Hook pembungkus untuk mengakses konteks autentikasi dan otorisasi peran pengguna

import { useAuth as useAuthContext } from '../context/AuthContext';

export function useAuth() {
  return useAuthContext();
}
