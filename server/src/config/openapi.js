// Definisi Dokumen Spesifikasi OpenAPI 3.0.3 untuk External Integration API

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'MBG Bandung — External Integration API',
    version: '1.0.0',
    description: `
API pertukaran data Program Makan Bergizi Gratis (MBG) Pemerintah Kota Bandung untuk integrasi sistem mitra kerja dan instansi pemerintah. Seluruh endpoint beroperasi dalam mode **Read-Only (GET)** dan dilindungi oleh otentikasi berbasis **API Key**.

---

### Panduan Singkat (Quick Start)
1. **Dapatkan Kunci**: Masuk ke panel admin dashboard menu **API Keys**, buat kunci baru sesuai nama instansi pemanggil.
2. **Uji Coba Langsung**:
   - Klik tombol **Authorize (Kunci)** di kanan atas dokumentasi ini.
   - Masukkan kunci API ke dalam kolom input (\`mbg_...\`), lalu klik **Authorize**.
   - Pilih salah satu endpoint di bawah (misalnya \`/sppg\`), klik **Try it out**, kemudian klik **Execute**.

---

### Header Permintaan
Setiap panggilan API wajib menyertakan header otentikasi berikut:

| Header | Wajib | Nilai | Contoh |
| :--- | :---: | :--- | :--- |
| \`X-API-Key\` | **Ya** | Kunci API aktif yang diterbitkan oleh sistem MBG | \`mbg_live_1234567890abcdef\` |
| \`Accept\` | Opsional | Tipe MIME yang diterima | \`application/json\` |

---

### Standar Format Respons
API selalu mengembalikan payload dalam amplop (*envelope*) JSON konsisten:

**Respons Berhasil (HTTP 200 OK):**
\`\`\`json
{
  "success": true,
  "count": 1,
  "data": [ ... ]
}
\`\`\`

**Respons Galat (HTTP 4xx / 5xx):**
\`\`\`json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED | FORBIDDEN | DOCS_RATE_LIMIT_EXCEEDED",
    "message": "Deskripsi kesalahan spesifik"
  }
}
\`\`\`

---

### Kode Status HTTP
- \`200 OK\`: Permintaan berhasil diproses.
- \`400 Bad Request\`: Format parameter query tidak valid.
- \`401 Unauthorized\`: Header \`X-API-Key\` kosong, salah, atau tidak dikenali.
- \`403 Forbidden\`: Kunci API telah dicabut (*revoked*) oleh admin.
- \`404 Not Found\`: Alamat endpoint tidak ditemukan.
- \`429 Too Many Requests\`: Batas laju panggilan terlampaui.
- \`500 Internal Server Error\`: Gangguan internal server basis data.

---

### Batas Panggilan (Rate Limiting) & Caching
- **Kapasitas**: Maksimal **60 permintaan per 15 menit** per IP untuk endpoint data, serta **30 permintaan per 1 menit** untuk dokumentasi ini.
- **Header**: Respons menyertakan \`RateLimit-Limit\`, \`RateLimit-Remaining\`, dan \`RateLimit-Reset\`.
- **Rekomendasi**: Simpan hasil panggilan data master (\`/sppg\`, \`/sekolah\`) ke dalam *cache* lokal selama 5–15 menit untuk meminimalkan beban jaringan.

---

### Contoh Pemanggilan

#### cURL
\`\`\`bash
curl -X GET "https://mbg.bandung.go.id/api/v1/integration/sppg?aktif=true" \\
  -H "X-API-Key: mbg_live_1234567890abcdef" \\
  -H "Accept: application/json"
\`\`\`

#### Node.js / JavaScript (Fetch)
\`\`\`javascript
const res = await fetch('https://mbg.bandung.go.id/api/v1/integration/sppg?aktif=true', {
  headers: {
    'X-API-Key': process.env.MBG_API_KEY,
    'Accept': 'application/json'
  }
});
const { success, count, data } = await res.json();
\`\`\`

#### Python (Requests)
\`\`\`python
import os, requests

headers = {
    "X-API-Key": os.getenv("MBG_API_KEY"),
    "Accept": "application/json"
}
res = requests.get("https://mbg.bandung.go.id/api/v1/integration/sppg?aktif=true", headers=headers)
data = res.json().get("data", [])
\`\`\`

---

### Kebijakan Perlindungan Data Pribadi
Sesuai kepatuhan perlindungan data pribadi, seluruh field kontak personal (nomor telepon seluler dan alamat email pribadi kepala unit dapur/SPPG) telah disaring dan dikecualikan dari antarmuka integrasi publik ini.
    `.trim(),
    contact: {
      name: 'Tim Pengelola MBG Kota Bandung',
      url: 'https://mbg.bandung.go.id',
    },
  },
  servers: [
    {
      url: '/api/v1/integration',
      description: 'Production / Local Integration Base URL',
    },
  ],
  security: [
    {
      ApiKeyAuth: [],
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
        description: 'Kunci otorisasi API Key rahasia (contoh: mbg_...)',
      },
    },
    schemas: {
      StandardError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'UNAUTHORIZED' },
              message: { type: 'string', example: 'API Key tidak valid.' },
            },
          },
        },
      },
      SppgItem: {
        type: 'object',
        properties: {
          id_sppg: { type: 'integer', example: 1 },
          nama: { type: 'string', example: 'SPPG Batununggal Mandiri' },
          alamat: { type: 'string', example: 'Jl. Soekarno Hatta No. 120' },
          latitude: { type: 'number', format: 'float', example: -6.94212 },
          longitude: { type: 'number', format: 'float', example: 107.63214 },
          waktu_masak: { type: 'string', nullable: true, example: '03:00:00' },
          waktu_mulai_distribusi: { type: 'string', nullable: true, example: '06:00:00' },
          waktu_selesai_distribusi: { type: 'string', nullable: true, example: '08:30:00' },
          isactive: { type: 'boolean', example: true },
          nama_yayasan: { type: 'string', nullable: true, example: 'Yayasan Peduli Gizi' },
          kelurahan_nama: { type: 'string', nullable: true, example: 'Mengger' },
          kecamatan_nama: { type: 'string', nullable: true, example: 'Bandung Kidul' },
          datecreated: { type: 'string', format: 'date-time' },
        },
      },
      SekolahItem: {
        type: 'object',
        properties: {
          id_sekolah: { type: 'integer', example: 10 },
          nama: { type: 'string', example: 'SD Negeri Mengger 1' },
          alamat: { type: 'string', example: 'Jl. Mengger Girang No. 15' },
          latitude: { type: 'number', format: 'float', example: -6.95012 },
          longitude: { type: 'number', format: 'float', example: 107.63581 },
          jumlah_porsi: { type: 'integer', example: 350 },
          tanggal_pemberian: { type: 'string', format: 'date', nullable: true, example: '2026-09-01' },
          isactive: { type: 'boolean', example: true },
          sppg: {
            type: 'object',
            nullable: true,
            properties: {
              id_sppg: { type: 'integer', example: 1 },
              nama: { type: 'string', example: 'SPPG Batununggal Mandiri' },
            },
          },
          kelurahan_nama: { type: 'string', nullable: true, example: 'Mengger' },
          kecamatan_nama: { type: 'string', nullable: true, example: 'Bandung Kidul' },
          datecreated: { type: 'string', format: 'date-time' },
        },
      },
      KoperasiItem: {
        type: 'object',
        properties: {
          id_koperasi: { type: 'integer', example: 3 },
          nama: { type: 'string', example: 'Koperasi Produsen Pangan Sejahtera' },
          alamat: { type: 'string', example: 'Jl. Buah Batu No. 88' },
          latitude: { type: 'number', format: 'float', example: -6.93819 },
          longitude: { type: 'number', format: 'float', example: 107.62531 },
          isactive: { type: 'boolean', example: true },
          kelurahan_nama: { type: 'string', nullable: true, example: 'Cijagra' },
          kecamatan_nama: { type: 'string', nullable: true, example: 'Lengkong' },
        },
      },
      PasarItem: {
        type: 'object',
        properties: {
          id_pasar: { type: 'integer', example: 5 },
          nama: { type: 'string', example: 'Pasar Tradisional Ciroyom' },
          alamat: { type: 'string', example: 'Jl. Ciroyom Barat' },
          latitude: { type: 'number', format: 'float', example: -6.91422 },
          longitude: { type: 'number', format: 'float', example: 107.58319 },
          isactive: { type: 'boolean', example: true },
          kelurahan_nama: { type: 'string', nullable: true, example: 'Ciroyom' },
          kecamatan_nama: { type: 'string', nullable: true, example: 'Andir' },
        },
      },
      BahanBakuItem: {
        type: 'object',
        properties: {
          id_bahan: { type: 'integer', example: 12 },
          nama: { type: 'string', example: 'Kangkung Hidroponik' },
          jenis: { type: 'string', example: 'Sayuran' },
          rata2produksi: { type: 'number', example: 45.5 },
          is_kg: { type: 'boolean', example: true },
        },
      },
      BuruanSaeItem: {
        type: 'object',
        properties: {
          id_buruan: { type: 'integer', example: 8 },
          nama: { type: 'string', example: 'Buruan SAE RW 05 Sukamiskin' },
          alamat: { type: 'string', example: 'Komplek Sukamiskin Asri' },
          latitude: { type: 'number', format: 'float', example: -6.91102 },
          longitude: { type: 'number', format: 'float', example: 107.67812 },
          isactive: { type: 'boolean', example: true },
          kelurahan_nama: { type: 'string', nullable: true, example: 'Sukamiskin' },
          kecamatan_nama: { type: 'string', nullable: true, example: 'Arcamanik' },
          bahan_baku: {
            type: 'array',
            items: { $ref: '#/components/schemas/BahanBakuItem' },
          },
        },
      },
    },
  },
  paths: {
    '/sppg': {
      get: {
        tags: ['SPPG'],
        summary: 'Ambil daftar Satuan Pelayanan Pangan Gizi (SPPG / Dapur)',
        description: 'Mengembalikan daftar dapur/SPPG aktif beserta koordinat dan waktu operasional. Kolom kontak pribadi kepala dapur dikecualikan.',
        parameters: [
          {
            name: 'aktif',
            in: 'query',
            description: 'Filter status aktif ("true" atau "false")',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: {
            description: 'Data SPPG berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    count: { type: 'integer', example: 1 },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/SppgItem' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Autentikasi gagal (API Key tidak disertakan atau salah)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          403: {
            description: 'Akses ditolak (API Key telah dicabut/revoked)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          429: {
            description: 'Batas kuota request terlampaui (Rate limit)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
        },
      },
    },
    '/sekolah': {
      get: {
        tags: ['Sekolah'],
        summary: 'Ambil daftar Sekolah sasaran penerima manfaat MBG',
        description: 'Mengembalikan daftar sekolah sasaran penerima program makanan bergizi, jumlah porsi siswa, dan SPPG penyuplai.',
        parameters: [
          {
            name: 'aktif',
            in: 'query',
            description: 'Filter status aktif ("true" atau "false")',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'id_sppg',
            in: 'query',
            description: 'Filter berdasarkan ID SPPG rekanan',
            required: false,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          200: {
            description: 'Data sekolah berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    count: { type: 'integer', example: 1 },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/SekolahItem' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Autentikasi gagal (API Key tidak disertakan atau salah)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          403: {
            description: 'Akses ditolak (API Key telah dicabut/revoked)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          429: {
            description: 'Batas kuota request terlampaui (Rate limit)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
        },
      },
    },
    '/koperasi': {
      get: {
        tags: ['Koperasi'],
        summary: 'Ambil daftar Koperasi penyedia bahan pangan',
        description: 'Mengembalikan daftar koperasi pangan di Kota Bandung yang terdaftar sebagai mitra rantai pasok program MBG.',
        parameters: [
          {
            name: 'aktif',
            in: 'query',
            description: 'Filter status aktif ("true" atau "false")',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: {
            description: 'Data koperasi berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    count: { type: 'integer', example: 1 },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/KoperasiItem' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Autentikasi gagal',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          403: {
            description: 'API Key revoked',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          429: {
            description: 'Rate limit terlampaui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
        },
      },
    },
    '/pasar': {
      get: {
        tags: ['Pasar'],
        summary: 'Ambil daftar Pasar penyuplai komoditas',
        description: 'Mengembalikan daftar pasar tradisional dan modern pendukung logistik program MBG di Kota Bandung.',
        parameters: [
          {
            name: 'aktif',
            in: 'query',
            description: 'Filter status aktif ("true" atau "false")',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: {
            description: 'Data pasar berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    count: { type: 'integer', example: 1 },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PasarItem' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Autentikasi gagal',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          403: {
            description: 'API Key revoked',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          429: {
            description: 'Rate limit terlampaui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
        },
      },
    },
    '/buruan-sae': {
      get: {
        tags: ['Buruan SAE'],
        summary: 'Ambil daftar kebun Buruan SAE dan komoditas panennya',
        description: 'Mengembalikan daftar titik kebun pangan perkotaan Buruan SAE, lokasi, dan daftar komoditas/bahan baku yang diproduksi.',
        parameters: [
          {
            name: 'aktif',
            in: 'query',
            description: 'Filter status aktif ("true" atau "false")',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: {
            description: 'Data Buruan SAE berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    count: { type: 'integer', example: 1 },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/BuruanSaeItem' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Autentikasi gagal',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          403: {
            description: 'API Key revoked',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
          429: {
            description: 'Rate limit terlampaui',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardError' } } },
          },
        },
      },
    },
  },
};

module.exports = openApiSpec;
