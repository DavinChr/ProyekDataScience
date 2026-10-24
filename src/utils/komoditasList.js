// src/utils/komoditasList.js
// DEPRECATED: Seluruh master data JENIS dan KOMODITAS kini 100% tersimpan di database PostgreSQL
// dan diambil secara dinamis via API backend (GET /api/jenis & GET /api/komoditas melalui src/api/masterData.api.js).
//
// File ini tidak lagi menjadi sumber kebenaran (source of truth) data aplikasi.

export const JENIS_KOMODITAS = [];
export const KOMODITAS_BY_JENIS = {};
export const DAFTAR_KOMODITAS = [];


