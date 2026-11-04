# 1. Executive Summary

## 1.1 Deskripsi Proyek
**MBG Bandung Dashboard** (Makan Bergizi Gratis - Kota Bandung) merupakan sebuah sistem informasi berbasis web (*Web Geographic Information System* / WebGIS) yang dirancang untuk keperluan Monitoring dan Evaluasi (MONEV) program penyediaan makanan bergizi. Sistem ini memfasilitasi pemantauan spasial, manajemen data logistik, dan pelacakan alur distribusi dari titik penyedia (SPPG) ke titik penerima (Sasaran).

## 1.2 Tujuan dan Lingkup
Tujuan utama sistem ini adalah memberikan visibilitas penuh (*end-to-end*) terhadap operasional program MBG di wilayah Bandung.
Cakupan fungsional utama meliputi:
*   **Pemetaan Spasial (WebGIS):** Visualisasi sebaran SPPG (Sentra Pengolahan Pangan Gizi), Titik Sasaran (Sekolah/Penerima), Buruan Sae (Urban Farming), dan Pasar pendukung menggunakan peta interaktif 3D.
*   **Manajemen Data (CRUD):** Pengelolaan master data SPPG, Sasaran, Kendaraan, dan logistik bahan baku.
*   **Tracking Distribusi:** Penjadwalan, kapasitas kendaraan, dan estimasi rute/waktu masak dan distribusi.
*   **Audit Trail:** Perekaman histori perubahan data (Logging) pada entitas krusial untuk memastikan akuntabilitas (MONEV).

## 1.3 Ringkasan Teknologi (Tech Stack)
Proyek ini mengadopsi arsitektur **Client-Server** terpisah (Decoupled Architecture) dengan tumpukan teknologi modern:

| Komponen | Teknologi Utama | Deskripsi |
| :--- | :--- | :--- |
| **Frontend (Client)** | React.js (Vite), TailwindCSS | Antarmuka pengguna responsif dan dinamis. |
| **Geospatial (Peta)** | MapLibre GL JS, deck.gl, Turf.js | Rendering peta interaktif, layer data 3D, dan analisis spasial. |
| **Backend (API)** | Node.js, Express.js | Pengendali logika bisnis dan penyedia RESTful API. |
| **Database** | PostgreSQL | Relational Database Management System (RDBMS) yang tangguh dan terisolasi dalam container Docker. |
| **Keamanan** | JWT, bcrypt, Helmet.js | Autentikasi berbasis token, hashing kata sandi, dan perlindungan HTTP header. |

## 1.4 Status Teknis Saat Ini
Saat ini, proyek berada pada fase **Development / Minimum Viable Product (MVP)**.
*   **Struktur Database:** Skema inti telah diimplementasikan, mendukung relasi *One-to-Many* (contoh: SPPG ke Sasaran) dan *Many-to-Many* (contoh: SPPG ke Bahan Baku).
*   **API & Backend:** Modul manajemen utama (Auth, SPPG, Sasaran, Location) telah tersedia dan terlindungi oleh otorisasi JWT.
*   **Frontend:** Dashboard analitik dan pemetaan spasial telah terintegrasi dengan backend.

## 1.5 Kesimpulan Eksekutif
Secara keseluruhan, arsitektur yang dipilih (Node.js + React + PostgreSQL) sangat skalabel dan sesuai untuk kebutuhan *real-time monitoring* di masa depan. Pemisahan *frontend* dan *backend* memudahkan pemeliharaan secara mandiri, sementara arsitektur multi-container Docker meminimalisir ketergantungan eksternal serta menjamin keamanan dan kedaulatan data pada server VPS UNPAR.
