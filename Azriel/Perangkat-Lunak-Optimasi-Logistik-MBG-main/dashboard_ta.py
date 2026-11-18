"""
=====================================================================================
 DASHBOARD TERPADU OPTIMASI LOGISTIK PROGRAM MAKAN BERGIZI GRATIS (MBG) KOTA BANDUNG
=====================================================================================

Modul yang tersedia:
    1. Optimasi Rute (CVRPTW)
       Menyusun rute dan jadwal kendaraan logistik dari SPPG ke sekolah sasaran
       penerima MBG pada kondisi saat ini (data DKPP versi 11 September 2026).
    2. Optimasi Lokasi-Alokasi (CPMP)
       Mencari klaster sekolah sasaran baru untuk sebuah SPPG berdasarkan
       kapasitas produksi (2.500 / 3.000 porsi) dan radius layanan (6 km),
       lalu membandingkannya dengan kondisi saat ini.

Cara menjalankan (dari folder yang sama dengan file ini):
    streamlit run dashboard_ta.py

File yang dibutuhkan di folder yang sama:
    - Data_Logistik_MBG_Final.csv  (dataset hasil prapemrosesan data DKPP 11-09-2026)
    - folder "cache/"              (cache unduhan OpenStreetMap: jaringan jalan & batas Kelurahan,
                                    dibuat otomatis)

Struktur kode:
    BAGIAN 0  : Import dan konfigurasi halaman
    BAGIAN 1  : Konstanta dan parameter default (jenis kendaraan, warna, operasional)
    BAGIAN 2  : Fungsi utilitas (Haversine, konversi jam, dll.)
    BAGIAN 3  : Pemuatan dan pembersihan dataset
    BAGIAN 4  : Penyusunan matriks jarak berbasis jaringan jalan (OSMnx + Dijkstra)
    BAGIAN 4B : Batas wilayah Kelurahan Kota Bandung (OpenStreetMap)
    BAGIAN 5  : Algoritma CVRPTW (optimasi rute)
    BAGIAN 6  : Algoritma CPMP (optimasi lokasi-alokasi) + perbandingan dengan kondisi saat ini
    BAGIAN 7  : Komponen sidebar (input parameter dan kontrol kendaraan)
    BAGIAN 8  : Visualisasi peta (Folium)
    BAGIAN 9  : Tabel hasil
    BAGIAN 10 : Halaman (Menu Utama, CVRPTW, CPMP)
    BAGIAN 11 : Router aplikasi
"""

# =====================================================================================
# BAGIAN 0 : IMPORT DAN KONFIGURASI HALAMAN
# =====================================================================================
import hashlib
import json
import math
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeout, as_completed
from datetime import datetime, time
from pathlib import Path

import folium
import networkx as nx
import numpy as np
import osmnx as ox
import pandas as pd
import requests
import streamlit as st
from branca.element import MacroElement
from folium import plugins
from jinja2 import Template
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, mapping, shape
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep
from streamlit_folium import st_folium

# Gunakan daftar sertifikat Windows/OS untuk koneksi HTTPS (unduhan OpenStreetMap).
# Mencegah error "CERTIFICATE_VERIFY_FAILED" bila jaringan/antivirus memakai sertifikat lokal.
# Pasang dengan: pip install truststore  (opsional; bila tidak ada, Python memakai certifi).
try:
    import truststore
    truststore.inject_into_ssl()
except ImportError:
    pass

st.set_page_config(page_title="Dashboard Terpadu Logistik MBG", page_icon="🍱", layout="wide")

FOLDER_APLIKASI = Path(__file__).resolve().parent
NAMA_FILE_DATASET = "Data_Logistik_MBG_Final.csv"
NAMA_FILE_YAYASAN = "Data_Yayasan_SPPG.csv"  # Nama SPPG -> Nama Yayasan (dari data DKPP 11-09-2026)

# Cache OSMnx disimpan di folder aplikasi agar unduhan jaringan jalan tidak diulang.
ox.settings.use_cache = True
ox.settings.cache_folder = str(FOLDER_APLIKASI / "cache")

# Status halaman (Multi-Page Application berbasis session_state)
if "page" not in st.session_state:
    st.session_state.page = "home"


def go_to_home():
    st.session_state.page = "home"


def go_to_cvrptw():
    st.session_state.page = "cvrptw"


def go_to_cpmp():
    st.session_state.page = "cpmp"


# =====================================================================================
# BAGIAN 1 : KONSTANTA DAN PARAMETER DEFAULT
# =====================================================================================

# --- Kapasitas produksi SPPG dan radius layanan ----------------------------------------
PILIHAN_KAPASITAS_SPPG = {
    2500: "2.500 porsi — kapasitas standar SPPG",
    3000: "3.000 porsi — kapasitas maksimal (juru masak bersertifikat BNSP)",
}
MAKS_RADIUS_METER = 6000  # Radius layanan maksimal SPPG

# --- Jenis kendaraan logistik ----------------------------------------------------------
# min/max  = rentang kapasitas muatan (porsi / food tray) yang dapat dipilih (0 s.d. kapasitas maksimal)
# default  = nilai awal slider
JENIS_KENDARAAN = {
    "Blind Van": {
        "min": 0, "max": 800, "default": 600, "step": 10,
    },
    "Mobil Boks Niaga": {
        "min": 0, "max": 1050, "default": 1000, "step": 50,
    },
    "Sepeda Motor Roda Tiga": {
        "min": 0, "max": 500, "default": 450, "step": 10,
    },
    "Sepeda Motor Roda Dua": {
        "min": 0, "max": 50, "default": 50, "step": 5,
    },
}
MAKS_JUMLAH_KENDARAAN = 4

# --- Warna rute kendaraan: cerah & kontras terhadap peta OpenStreetMap ------------
# (sengaja menghindari biru = SPPG dan hijau tua = sekolah)
WARNA_KENDARAAN = [
    {"hex": "#FF1744", "emoji": "🟥", "nama": "Merah"},
    {"hex": "#FF9100", "emoji": "🟧", "nama": "Oranye"},
    {"hex": "#00B8D4", "emoji": "🟦", "nama": "Cyan"},
    {"hex": "#C51162", "emoji": "🟪", "nama": "Magenta"},
]

# --- Warna penanda (marker) ----------------------------------------------------------
# Nilai hex di sini menyamakan warna legenda dengan palet ikon folium.Icon.
WARNA_IKON_HEX = {"blue": "#38AADD", "green": "#72B026", "purple": "#D252B9", "gray": "#575757"}
KATEGORI_CPMP = {
    "Sama":        {"ikon": "green",  "label": "Penerima saat ini & terpilih CPMP"},
    "Hanya CPMP":  {"ikon": "purple", "label": "Hanya hasil CPMP (rekomendasi baru)"},
    "Hanya DKPP":  {"ikon": "gray",   "label": "Hanya kondisi saat ini (tidak terpilih CPMP)"},
}

# --- Parameter operasional default (dapat diubah di sidebar 'Parameter Operasional') ---
PARAMETER_DEFAULT = {
    "jam_mulai": "07:30",          # Waktu mulai pemuatan pertama
    "kecepatan_kmj": 20,           # Kecepatan rata-rata kendaraan di dalam kota
    "loading_detik": 0.67,         # ±10 menit untuk 900 boks
    "unloading_detik": 0.67,       # Disamakan dengan waktu pemuatan
    "parkir_menit": 3,             # Waktu parkir & manuver per sekolah
    "pendinginan_menit": 20,       # Makanan didiamkan sebelum dimuat
    "batas_kritis_menit": 180,     # Batas kualitas makanan (termasuk pendinginan)
    "maks_singgah": 4,             # Maksimal sekolah per trip
    "jam_makan_default": "09:30",  # Asumsi bila sekolah tidak memiliki jam makan
    # Sesi Jam Makan 2 (sesi siang)
    "proporsi_sesi_2": 0.5,        # Asumsi porsi sesi siang (mis. SD kelas 4-6) = 50% dari total siswa
    "jam_mulai_sesi_2": "11:00",   # Asumsi waktu mulai pemuatan Sesi 2 (sesi siang)
}
# Bobot heuristik multi-objektif untuk menentukan prioritas sekolah berikutnya pada rute
BOBOT_WAKTU, BOBOT_DEADLINE, BOBOT_KUALITAS = 0.3, 0.4, 0.3

BUFFER_BBOX_DERAJAT = 0.015  # Penyangga batas area unduhan jaringan jalan (~1,5 km)


# =====================================================================================
# BAGIAN 2 : FUNGSI UTILITAS
# =====================================================================================
def hitung_haversine(lat1, lon1, lat2, lon2):
    """Jarak garis lurus di permukaan bumi (meter) antara dua titik koordinat."""
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi, dlon = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlon / 2.0) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def haversine_vektor(lat1, lon1, lat2, lon2):
    """Versi vektor (numpy) dari Haversine untuk menghitung banyak jarak sekaligus."""
    lat1, lon1, lat2, lon2 = map(lambda v: np.radians(np.asarray(v, dtype=float)), (lat1, lon1, lat2, lon2))
    a = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371000 * np.arcsin(np.sqrt(a))


def jam_ke_menit(jam_str, default=None):
    """Mengubah teks jam ('9:30', '09.30') menjadi menit sejak 00:00. Nilai kosong/0 -> default."""
    teks = str(jam_str).strip().replace(".", ":")
    if pd.isna(jam_str) or teks in ("", "-", "0", "nan", "None"):
        return default
    try:
        t = datetime.strptime(teks, "%H:%M")
        return t.hour * 60 + t.minute
    except ValueError:
        return default


def jam_makan_2_valid(jam_makan_1, jam_makan_2, jam_makan_default=570):
    """True bila sekolah memiliki Jam Makan 2 yang sah (terisi dan lebih siang dari Jam Makan 1)."""
    jm2 = jam_ke_menit(jam_makan_2)
    return jm2 is not None and jm2 > jam_ke_menit(jam_makan_1, jam_makan_default)


def menit_ke_jam(menit):
    """Mengubah menit sejak 00:00 menjadi teks 'HH:MM'."""
    if menit is None or (isinstance(menit, float) and math.isnan(menit)):
        return "-"
    menit = int(round(menit))
    return f"{(menit // 60) % 24:02d}:{menit % 60:02d}"


def singkat(nama):
    """Menyingkat nama SPPG agar label di sidebar tidak terlalu panjang."""
    return str(nama).replace("SPPG Kota Bandung ", "SPPG ")


def format_angka(n):
    """Format angka ribuan gaya Indonesia: 2500 -> '2.500'."""
    return f"{int(round(n)):,}".replace(",", ".")


def format_km(meter):
    """Format jarak meter -> kilometer dengan koma desimal: 1780 -> '1,78 km'."""
    return f"{meter / 1000:.2f}".replace(".", ",") + " km"


def buat_id_unik(daftar_nama):
    """Memberi akhiran (#2, #3, ...) pada nama sekolah yang kembar agar dapat dipakai sebagai ID node."""
    hitung, hasil = {}, []
    for nama in daftar_nama:
        hitung[nama] = hitung.get(nama, 0) + 1
        hasil.append(nama if hitung[nama] == 1 else f"{nama} #{hitung[nama]}")
    return hasil


def hash_konfigurasi(cfg):
    """Sidik jari singkat dari konfigurasi; dipakai agar kunci widget filter berganti tiap eksekusi baru."""
    return hashlib.md5(json.dumps(cfg, sort_keys=True, default=str).encode()).hexdigest()[:8]


# =====================================================================================
# BAGIAN 3 : PEMUATAN DAN PEMBERSIHAN DATASET
# =====================================================================================
PEMETAAN_KOLOM = {
    "No": "no",
    "Nama SPPG": "nama_sppg",
    "Kecamatan_SPPG": "kecamatan_sppg",
    "Alamat_SPPG": "alamat_sppg",
    "Lat_SPPG": "lat_sppg",
    "Long_SPPG": "lon_sppg",
    "Nama_Sekolah": "sekolah",
    "Alamat_Sekolah": "alamat_sekolah",
    "Lat_Sekolah": "lat_sekolah",
    "Long_Sekolah": "lon_sekolah",
    "skor_fuzzy": "skor_fuzzy",
    "sumber_koordinat": "sumber_koordinat",
    "Jumlah_Siswa": "porsi",
    "Jam makan 1": "jam_makan_1",
    "Jam makan 2": "jam_makan_2",
}


@st.cache_data(show_spinner="Memuat dataset DKPP...")
def muat_dataset():
    """
    Memuat Data_Logistik_MBG_Final.csv dan menyeragamkan nama kolom.
    Setiap baris = satu pasangan SPPG -> sekolah penerima MBG (data DKPP versi 11 September 2026).
    """
    df = pd.read_csv(FOLDER_APLIKASI / NAMA_FILE_DATASET).rename(columns=PEMETAAN_KOLOM)

    # 1) Nama sekolah: hapus spasi berlebih & perbaiki nama yang rusak menjadi '#NAME?'
    #    (terjadi karena Excel membaca nama berawalan '-' sebagai rumus).
    df["sekolah"] = df["sekolah"].astype(str).str.strip()
    nama_rusak = df["sekolah"].str.upper().isin(["#NAME?", "#NAME", "NAN", ""])
    df.loc[nama_rusak, "sekolah"] = "Sekolah Tanpa Nama (Baris No. " + df.loc[nama_rusak, "no"].astype(str) + ")"
    df["nama_rusak"] = nama_rusak

    # 2) Jumlah porsi & jam makan
    df["porsi"] = pd.to_numeric(df["porsi"], errors="coerce").fillna(0).astype(int)
    #    Format jam diseragamkan menjadi HH:MM (mis. '9:30' -> '09:30'); jam kosong / '0' -> '-'
    df["jam_makan_1"] = df["jam_makan_1"].map(lambda j: menit_ke_jam(jam_ke_menit(j)))
    df["jam_makan_2"] = df["jam_makan_2"].map(lambda j: menit_ke_jam(jam_ke_menit(j)))

    # 3) Kunci unik sekolah = nama + koordinat (nama saja tidak cukup karena banyak nama kembar,
    #    misalnya 'TK Aisyiyah' di lokasi berbeda).
    df["kunci_sekolah"] = (
        df["sekolah"].str.lower() + "|" + df["lat_sekolah"].round(6).astype(str) + "|" + df["lon_sekolah"].round(6).astype(str)
    )

    # 4) Jarak GARIS LURUS (Haversine) sekolah ke SPPG yang melayaninya saat ini.
    #    Dipakai untuk kriteria radius layanan 6 km & pengurutan CPMP. Jarak tempuh jalan riil
    #    dihitung terpisah dari jaringan jalan OSM (lihat tambah_jarak_jalan()).
    df["jarak_m"] = haversine_vektor(df["lat_sppg"], df["lon_sppg"], df["lat_sekolah"], df["lon_sekolah"])

    # 5) Nama yayasan pengelola SPPG (opsional; diambil dari Data_Yayasan_SPPG.csv)
    df["yayasan"] = "-"
    file_yayasan = FOLDER_APLIKASI / NAMA_FILE_YAYASAN
    if file_yayasan.exists():
        normal = lambda x: " ".join(str(x).split()).casefold()
        peta_yayasan = {normal(a): b for a, b in pd.read_csv(file_yayasan).itertuples(index=False)}
        df["yayasan"] = df["nama_sppg"].map(lambda n: peta_yayasan.get(normal(n), "-"))

    # 6) Ganti tanda backtick (`) dengan apostrof (') pada seluruh kolom teks, mis. "Qur`an" -> "Qur'an".
    #    Folium menulis tooltip & popup peta ke dalam string JavaScript yang diapit backtick, sehingga
    #    backtick di tengah nama sekolah/yayasan membuat skrip peta error dan peta tidak tampil.
    for kolom in df.select_dtypes(include="object").columns:
        df[kolom] = df[kolom].str.replace("`", "'", regex=False)
    return df


def info_sppg(df, nama_sppg):
    """Mengambil informasi (nama, yayasan, alamat, kecamatan, koordinat) sebuah SPPG."""
    r = df[df["nama_sppg"] == nama_sppg].iloc[0]
    return {
        "nama": nama_sppg,
        "yayasan": r["yayasan"],
        "alamat": r["alamat_sppg"],
        "kecamatan": r["kecamatan_sppg"],
        "lat": float(r["lat_sppg"]),
        "lon": float(r["lon_sppg"]),
    }


def daftar_sppg_unik(df):
    """Tabel ringkas seluruh SPPG (dipakai untuk mencari SPPG alternatif terdekat)."""
    return df.drop_duplicates("nama_sppg")[["nama_sppg", "lat_sppg", "lon_sppg"]].reset_index(drop=True)


# =====================================================================================
# BAGIAN 4 : MATRIKS JARAK BERBASIS JARINGAN JALAN (OSMnx + KDTree + DIJKSTRA)
# =====================================================================================
def _koordinat_jalur(G, jalur_node):
    """Mengubah urutan node OSM menjadi daftar koordinat (lat, lon) yang mengikuti lekuk jalan."""
    if len(jalur_node) == 1:
        n = jalur_node[0]
        return [(G.nodes[n]["y"], G.nodes[n]["x"])]
    titik = []
    for u, v in zip(jalur_node[:-1], jalur_node[1:]):
        data = min(G.get_edge_data(u, v).values(), key=lambda d: d.get("length", float("inf")))
        if "geometry" in data:
            xs, ys = data["geometry"].xy
            segmen = list(zip(ys, xs))
        else:
            segmen = [(G.nodes[u]["y"], G.nodes[u]["x"]), (G.nodes[v]["y"], G.nodes[v]["x"])]
        if titik and titik[-1] == segmen[0]:
            segmen = segmen[1:]
        titik.extend(segmen)
    return titik


def _rekonstruksi_jalur(pred, asal, tujuan):
    """Menelusuri balik hasil Dijkstra (predecessor) untuk memperoleh jalur asal -> tujuan."""
    jalur = [tujuan]
    while jalur[-1] != asal:
        jalur.append(pred[jalur[-1]][0])
    return jalur[::-1]


# --- Pengaturan unduhan jaringan jalan (Overpass API) -------------------------------------
SERVER_OVERPASS = [  # Diakses BERSAMAAN (paralel); jawaban sukses tercepat yang dipakai
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
BATAS_WAKTU_UNDUH_DETIK = 150  # Batas tunggu unduhan agar total proses <= ±3 menit
USER_AGENT_OVERPASS = "DashboardMBG-TugasAkhir/1.0 (OSMnx; Streamlit)"
FOLDER_JALAN = FOLDER_APLIKASI / "cache" / "jaringan_jalan_per_area"
FAKTOR_JALAN_GARIS_LURUS = 1.3  # Rasio umum jarak jalan / jarak garis lurus di perkotaan (cadangan)

# Filter jalan yang dapat dilalui mobil ('drive'), sama dengan network_type="drive" pada OSMnx
_FILTER_DRIVE_CADANGAN = (
    '["highway"]["area"!~"yes"]["access"!~"private"]'
    '["highway"!~"abandoned|bridleway|bus_guideway|construction|corridor|cycleway|elevator|escalator|footway|'
    'no|path|pedestrian|planned|platform|proposed|raceway|razed|service|steps|track"]'
    '["motor_vehicle"!~"no"]["motorcar"!~"no"]'
    '["service"!~"alley|driveway|emergency_access|parking|parking_aisle|private"]'
)


class JaringanJalanTidakTersedia(Exception):
    """Dilempar bila seluruh server Overpass gagal/terlalu lama dalam batas waktu unduhan."""


def _filter_jalan_drive():
    try:
        return ox._overpass._get_network_filter("drive")
    except Exception:
        return _FILTER_DRIVE_CADANGAN


def _baca_indeks_area():
    """Daftar area jaringan jalan yang sudah pernah diunduh: [{'bbox': [barat, selatan, timur, utara], 'file': ...}]."""
    indeks = FOLDER_JALAN / "indeks.json"
    if indeks.exists():
        try:
            return json.loads(indeks.read_text(encoding="utf-8"))
        except ValueError:
            return []
    return []


def _cari_area_tersimpan(barat, selatan, timur, utara):
    """Mencari area tersimpan yang MENCAKUP area yang diminta (mis. klaster CPMP di dalam area SPPG)."""
    for area in _baca_indeks_area():
        b, s, t, u = area["bbox"]
        if b <= barat and s <= selatan and t >= timur and u >= utara and (FOLDER_JALAN / area["file"]).exists():
            return FOLDER_JALAN / area["file"]
    return None


@st.cache_resource(show_spinner=False, max_entries=10)
def _muat_graf_tersimpan(path_str):
    """Membaca graf jaringan jalan dari file .graphml (disimpan di memori agar tidak dibaca berulang)."""
    return ox.load_graphml(path_str)


def _unduh_osm_paralel(barat, selatan, timur, utara):
    """
    Mengirim permintaan yang sama ke SEMUA server Overpass sekaligus, lalu memakai jawaban
    sukses yang paling cepat datang. Proses dihentikan setelah BATAS_WAKTU_UNDUH_DETIK.
    """
    query = (f"[out:xml][timeout:120];(way{_filter_jalan_drive()}"
             f"({selatan},{barat},{utara},{timur});>;);out;")

    def minta(url):
        r = requests.post(url, data={"data": query}, headers={"User-Agent": USER_AGENT_OVERPASS},
                          timeout=BATAS_WAKTU_UNDUH_DETIK)
        sukses = r.status_code == 200 and "<osm" in r.text[:1000] and "runtime error" not in r.text[-3000:]
        if not sukses:
            raise RuntimeError(f"{url.split('/')[2]} menjawab HTTP {r.status_code}")
        return r.text

    pelaksana = ThreadPoolExecutor(max_workers=len(SERVER_OVERPASS))
    tugas = [pelaksana.submit(minta, url) for url in SERVER_OVERPASS]
    galat = []
    try:
        for selesai in as_completed(tugas, timeout=BATAS_WAKTU_UNDUH_DETIK):
            try:
                return selesai.result()
            except Exception as e:  # server ini gagal -> tunggu server lain
                galat.append(str(e))
    except FuturesTimeout:
        galat.append(f"tidak ada server yang menjawab dalam {BATAS_WAKTU_UNDUH_DETIK} detik")
    finally:
        pelaksana.shutdown(wait=False, cancel_futures=True)  # server yang lambat tidak ditunggu
    raise JaringanJalanTidakTersedia("; ".join(galat))


def ambil_jaringan_jalan(barat, selatan, timur, utara):
    """
    Mengambil jaringan jalan 'drive' OpenStreetMap HANYA untuk area SPPG & sekolah yang sedang
    dianalisis (bounding box + buffer). Dipakai oleh modul CVRPTW dan CPMP secara sama.

    1. Bila area ini (atau area lebih besar yang mencakupnya) sudah pernah diunduh,
       graf langsung dibaca dari folder cache/jaringan_jalan_per_area/ (hitungan detik).
    2. Bila belum, diunduh secara paralel dari beberapa server Overpass (maks. ±150 detik),
       lalu disimpan agar pemanggilan berikutnya cepat.
    """
    file_area = _cari_area_tersimpan(barat, selatan, timur, utara)
    if file_area is not None:
        G_area = _muat_graf_tersimpan(str(file_area))
        simpul = [n for n, d in G_area.nodes(data=True)
                  if selatan <= d["y"] <= utara and barat <= d["x"] <= timur]
        return G_area.subgraph(simpul)

    xml = _unduh_osm_paralel(barat, selatan, timur, utara)
    FOLDER_JALAN.mkdir(parents=True, exist_ok=True)
    nama = "area_" + hashlib.md5(f"{barat:.5f},{selatan:.5f},{timur:.5f},{utara:.5f}".encode()).hexdigest()[:10]
    file_osm, file_graphml = FOLDER_JALAN / f"{nama}.osm", FOLDER_JALAN / f"{nama}.graphml"
    file_osm.write_text(xml, encoding="utf-8")
    G = ox.graph_from_xml(file_osm, simplify=True)  # membentuk graf + panjang ruas (meter)
    ox.save_graphml(G, file_graphml)
    file_osm.unlink(missing_ok=True)
    indeks = [a for a in _baca_indeks_area() if a["file"] != file_graphml.name]
    indeks.append({"bbox": [barat, selatan, timur, utara], "file": file_graphml.name})
    (FOLDER_JALAN / "indeks.json").write_text(json.dumps(indeks, indent=1), encoding="utf-8")
    return G


def matriks_garis_lurus(lokasi):
    """
    CADANGAN bila jaringan jalan tidak dapat diunduh: jarak = Haversine x 1,3 (faktor kelokan jalan
    perkotaan) dan rute digambar sebagai garis lurus. Hasil ini TIDAK disimpan di cache, sehingga
    perhitungan berikutnya akan kembali mencoba memakai jaringan jalan riil.
    """
    jarak, geom = {}, {}
    for id_a, lat_a, lon_a in lokasi:
        for id_t, lat_t, lon_t in lokasi:
            if id_a != id_t:
                jarak[(id_a, id_t)] = hitung_haversine(lat_a, lon_a, lat_t, lon_t) * FAKTOR_JALAN_GARIS_LURUS
                geom[(id_a, id_t)] = [(lat_a, lon_a), (lat_t, lon_t)]
    return {"jarak": jarak, "geom": geom, "tanpa_jalan": list(jarak), "jumlah_node": 0}


@st.cache_data(show_spinner=False)
def bangun_matriks_jarak(lokasi):
    """
    Menyusun matriks jarak tempuh riil antar-lokasi (SPPG & sekolah).

    Parameter
    ---------
    lokasi : tuple of (id, lat, lon). Elemen pertama adalah SPPG.

    Langkah
    -------
    1. Ambil jaringan jalan 'drive' OSM sesuai bounding box seluruh lokasi (+ buffer).
    2. Node snapping: setiap lokasi dihubungkan ke 3 node jalan terdekat (KDTree).
    3. Dijkstra satu-sumber dijalankan sekali per node kandidat (jauh lebih cepat
       daripada menghitung setiap pasangan satu per satu).
    4. Jarak total = akses asal (Haversine) + jarak aspal + akses tujuan (Haversine);
       kombinasi kandidat terpendek yang dipilih.

    Return
    ------
    dict berisi 'jarak' {(asal, tujuan): meter}, 'geom' {(asal, tujuan): [(lat, lon), ...]},
    'tanpa_jalan' (pasangan yang tidak terhubung jalan -> memakai garis lurus), dan 'jumlah_node'.
    """
    # --- Unduh jaringan jalan sesuai area lokasi (+ buffer) ---------------------------
    lats, lons = [l[1] for l in lokasi], [l[2] for l in lokasi]
    utara, selatan = max(lats) + BUFFER_BBOX_DERAJAT, min(lats) - BUFFER_BBOX_DERAJAT
    timur, barat = max(lons) + BUFFER_BBOX_DERAJAT, min(lons) - BUFFER_BBOX_DERAJAT
    G = ambil_jaringan_jalan(barat, selatan, timur, utara)

    # --- Node snapping dengan KDTree --------------------------------------------------
    id_node = np.array(list(G.nodes))
    koord_node = np.array([[G.nodes[n]["y"], G.nodes[n]["x"]] for n in id_node])
    pohon = cKDTree(koord_node)
    k = min(3, len(id_node))
    kandidat = {}
    for lid, lat, lon in lokasi:
        _, idx = pohon.query([lat, lon], k=k)
        kandidat[lid] = [
            (id_node[i], hitung_haversine(lat, lon, koord_node[i][0], koord_node[i][1])) for i in np.atleast_1d(idx)
        ]

    node_tujuan = {n for daftar in kandidat.values() for n, _ in daftar}

    # --- Dijkstra satu-sumber per node kandidat ---------------------------------------
    jarak_node, jalur_node = {}, {}
    for sumber in node_tujuan:
        pred, dist = nx.dijkstra_predecessor_and_distance(G, sumber, weight="length")
        for t in node_tujuan:
            if t in dist:
                jarak_node[(sumber, t)] = dist[t]
                jalur_node[(sumber, t)] = _rekonstruksi_jalur(pred, sumber, t)

    # --- Matriks antar-lokasi -----------------------------------------------------------
    jarak, geom, tanpa_jalan = {}, {}, []
    for id_a, lat_a, lon_a in lokasi:
        for id_t, lat_t, lon_t in lokasi:
            if id_a == id_t:
                continue
            terbaik, pasangan = float("inf"), None
            for na, akses_a in kandidat[id_a]:
                for nt, akses_t in kandidat[id_t]:
                    aspal = jarak_node.get((na, nt))
                    if aspal is None:
                        continue
                    total = akses_a + aspal + akses_t
                    if total < terbaik:
                        terbaik, pasangan = total, (na, nt)
            if pasangan is None:  # Tidak ada jalan yang menghubungkan -> garis lurus
                jarak[(id_a, id_t)] = hitung_haversine(lat_a, lon_a, lat_t, lon_t)
                geom[(id_a, id_t)] = [(lat_a, lon_a), (lat_t, lon_t)]
                tanpa_jalan.append((id_a, id_t))
            else:
                jarak[(id_a, id_t)] = terbaik
                geom[(id_a, id_t)] = [(lat_a, lon_a)] + _koordinat_jalur(G, jalur_node[pasangan]) + [(lat_t, lon_t)]
    return {"jarak": jarak, "geom": geom, "tanpa_jalan": tanpa_jalan, "jumlah_node": len(id_node)}


# =====================================================================================
# BAGIAN 4B : BATAS WILAYAH KELURAHAN KOTA BANDUNG (OPENSTREETMAP)
# =====================================================================================
# Batas administrasi OSM di Indonesia: admin_level 6 = Kecamatan, admin_level 7 = Kelurahan/Desa.
# Kota Bandung memiliki 30 kecamatan dan 151 kelurahan. Data diunduh SEKALI dari Overpass API, lalu
# disimpan sebagai GeoJSON sehingga pemanggilan berikutnya cukup membaca file.
FILE_BATAS_KELURAHAN = FOLDER_APLIKASI / "cache" / "batas_kelurahan_kota_bandung.geojson"
TOLERANSI_PENYEDERHANAAN = 0.00003  # ±3 m; mengurangi jumlah titik poligon agar peta tetap ringan
GAYA_KELURAHAN = {"warna": "#212121", "isi": "#607D8B"}  # hitam keabuan: netral terhadap warna rute & ikon


def _poligon_dari_relasi(relasi):
    """Menyusun poligon (Multi)Polygon dari anggota way 'outer' dan 'inner' sebuah relasi batas OSM."""
    garis = {"outer": [], "inner": []}
    for anggota in relasi.get("members", []):
        if anggota.get("type") == "way" and anggota.get("geometry"):
            koordinat = [(t["lon"], t["lat"]) for t in anggota["geometry"]]
            if len(koordinat) >= 2:
                garis["inner" if anggota.get("role") == "inner" else "outer"].append(LineString(koordinat))
    luar = unary_union(list(polygonize(unary_union(garis["outer"])))) if garis["outer"] else None
    if luar is None or luar.is_empty:
        return None
    if garis["inner"]:
        dalam = unary_union(list(polygonize(unary_union(garis["inner"]))))
        luar = luar.difference(dalam)
    return luar.buffer(0)


def _overpass_json_paralel(query):
    """Mengirim query Overpass (keluaran JSON) ke semua server sekaligus; jawaban sukses tercepat yang dipakai."""
    def minta(url):
        r = requests.post(url, data={"data": query}, headers={"User-Agent": USER_AGENT_OVERPASS},
                          timeout=BATAS_WAKTU_UNDUH_DETIK)
        if r.status_code != 200:
            raise RuntimeError(f"{url.split('/')[2]} menjawab HTTP {r.status_code}")
        return r.json()["elements"]

    pelaksana = ThreadPoolExecutor(max_workers=len(SERVER_OVERPASS))
    tugas = [pelaksana.submit(minta, url) for url in SERVER_OVERPASS]
    galat = []
    try:
        for selesai in as_completed(tugas, timeout=BATAS_WAKTU_UNDUH_DETIK):
            try:
                return selesai.result()
            except Exception as e:
                galat.append(str(e))
    except FuturesTimeout:
        galat.append(f"tidak ada server yang menjawab dalam {BATAS_WAKTU_UNDUH_DETIK} detik")
    finally:
        pelaksana.shutdown(wait=False, cancel_futures=True)
    raise RuntimeError("; ".join(galat))


@st.cache_resource(show_spinner="Memuat batas wilayah Kelurahan...")
def muat_batas_kelurahan():
    """
    Daftar Kelurahan Kota Bandung: [{'kelurahan', 'kecamatan', 'geom' (shapely), 'geom_siap', 'geojson'}].
    Dibaca dari cache GeoJSON; bila belum ada, diunduh dari OpenStreetMap lalu disimpan.
      (1) Kelurahan (admin_level 7) dan Kecamatan (admin_level 6) diunduh beserta geometrinya.
      (2) Kecamatan induk setiap Kelurahan ditentukan secara spasial: Kecamatan yang memuat
          titik di dalam poligon Kelurahan tersebut.
    """
    if not FILE_BATAS_KELURAHAN.exists():
        area = 'area["name"="Kota Bandung"]["admin_level"="5"]->.kota;'
        relasi_kel = _overpass_json_paralel(
            f'[out:json][timeout:120];{area}rel(area.kota)["boundary"="administrative"]["admin_level"="7"];out geom;')
        relasi_kec = _overpass_json_paralel(
            f'[out:json][timeout:120];{area}rel(area.kota)["boundary"="administrative"]["admin_level"="6"];out geom;')
        kecamatan = [(r["tags"].get("name", "-"), _poligon_dari_relasi(r)) for r in relasi_kec]
        fitur = []
        for r in relasi_kel:
            geom = _poligon_dari_relasi(r)
            if geom is None:
                continue
            titik_dalam = geom.representative_point()  # titik yang pasti berada di dalam poligon Kelurahan
            nama_kec = next((n for n, g in kecamatan if g is not None and g.contains(titik_dalam)), "-")
            fitur.append({"type": "Feature",
                          "properties": {"kelurahan": r["tags"].get("name", "-"), "kecamatan": nama_kec},
                          "geometry": mapping(geom.simplify(TOLERANSI_PENYEDERHANAAN, preserve_topology=True))})
        FILE_BATAS_KELURAHAN.parent.mkdir(parents=True, exist_ok=True)
        FILE_BATAS_KELURAHAN.write_text(json.dumps({"type": "FeatureCollection", "features": fitur}), encoding="utf-8")

    data = json.loads(FILE_BATAS_KELURAHAN.read_text(encoding="utf-8"))
    hasil = []
    for f in data["features"]:
        geom = shape(f["geometry"])
        hasil.append({**f["properties"], "geom": geom, "geom_siap": prep(geom), "geojson": f})
    return hasil


def kelurahan_terkait(daftar_kelurahan, titik, garis):
    """
    Memilih Kelurahan yang BERHUBUNGAN dengan elemen yang sedang tampil di peta, yaitu yang memuat
    titik SPPG/sekolah atau dilalui garis rute kendaraan.
    titik : list (lat, lon)        garis : list koordinat rute [[(lat, lon), ...], ...]
    """
    objek = [Point(lon, lat) for lat, lon in titik] + [LineString([(lon, lat) for lat, lon in g]) for g in garis if len(g) >= 2]
    return [k for k in daftar_kelurahan if any(k["geom_siap"].intersects(o) for o in objek)]


def garis_rute_tampil(hasil, terpilih, kendaraan_tampil):
    """Koordinat seluruh segmen rute yang sedang ditampilkan di peta (sesuai filter Kontrol Kendaraan)."""
    garis = []
    for vid in kendaraan_tampil:
        for l in hasil["kendaraan_logistik"][vid]["log"]:
            if l["tipe"] != "Muat" and (vid, l["urutan"]) in terpilih:
                garis.append(hasil["geom"].get((l["asal"], l["tujuan"]), []))
    return garis


def tambah_batas_kelurahan(peta, titik, garis):
    """
    Menambahkan layer batas Kelurahan (hanya yang berhubungan dengan elemen di peta).
    Saat kursor diarahkan ke suatu wilayah, poligonnya disorot dan nama Kelurahan ditampilkan.
    Dipanggil SEBELUM rute digambar agar garis rute tetap berada di atas poligon.
    """
    try:
        daftar = kelurahan_terkait(muat_batas_kelurahan(), titik, garis)
    except Exception as e:  # mis. server OpenStreetMap tidak dapat diakses saat unduhan pertama
        st.caption(f"⚠️ Batas wilayah Kelurahan belum dapat dimuat ({e}).")
        return 0
    if not daftar:
        return 0
    grup = folium.FeatureGroup(name=f"🗺️ Batas Kelurahan ({len(daftar)})")
    folium.GeoJson(
        {"type": "FeatureCollection", "features": [k["geojson"] for k in daftar]},
        style_function=lambda _: {"color": GAYA_KELURAHAN["warna"], "weight": 2.6, "opacity": 0.9, "dashArray": "10 6",
                                  "fillColor": GAYA_KELURAHAN["isi"], "fillOpacity": 0.10},
        highlight_function=lambda _: {"weight": 4, "dashArray": "", "fillOpacity": 0.32},
        tooltip=folium.GeoJsonTooltip(fields=["kelurahan", "kecamatan"], aliases=["Kelurahan", "Kecamatan"],
                                      sticky=True),
    ).add_to(grup)
    grup.add_to(peta)
    return len(daftar)


# =====================================================================================
# BAGIAN 5 : ALGORITMA CVRPTW (OPTIMASI RUTE)
# =====================================================================================
def jalankan_cvrptw(id_sppg, pesanan, jarak, kendaraan_logistik_cfg, p):
    """
    CVRPTW terapan (multi-trip, split-delivery, kendaraan logistik heterogen, dua sesi jam makan).

    Parameter
    ---------
    id_sppg    : ID lokasi SPPG (depot)
    pesanan    : list dict {'id', 'porsi', 'jam_makan_1', 'jam_makan_2'}
    jarak      : dict {(asal, tujuan): meter} dari bangun_matriks_jarak()
    kendaraan_logistik_cfg : list dict {'id', 'jenis', 'kapasitas', 'warna', 'emoji'}
    p          : dict parameter operasional (lihat PARAMETER_DEFAULT)

    Sesi jam makan
    --------------
    Sekolah yang memiliki Jam Makan 2 (lebih siang dari Jam Makan 1) dipecah menjadi DUA titik
    permintaan: Sesi 1 (deadline Jam Makan 1) dan Sesi 2 (deadline Jam Makan 2). Porsi Sesi 2
    = 'proporsi_sesi_2' x total siswa (asumsi, misalnya SD kelas 4-6), sisanya untuk Sesi 1.
    Pemuatan Sesi 2 dimulai pada 'jam_mulai_sesi_2' (asumsi, default 11:00), atau lebih lambat bila
    masih ada kendaraan yang belum kembali ke SPPG dari Sesi 1.

    Alur setiap sesi
    ----------------
    1. Antrean pesanan diurutkan berdasarkan deadline tercepat, lalu porsi terbesar.
    2. Kendaraan yang paling awal menganggur dipilih; jika berada di sekolah, kembali ke SPPG.
    3. Pemuatan (satu dok muat, bergantian): sekolah dimasukkan selama muat, maksimal
       'maks_singgah' sekolah per trip. Sekolah yang porsinya melebihi kapasitas kendaraan
       dipecah (split-delivery) dan diangkut oleh kendaraan yang masih kosong.
    4. Urutan singgah ditentukan skor heuristik multi-objektif:
       skor = 0,3 x waktu tempuh + 0,4 x sisa waktu deadline + 0,3 x sisa waktu kualitas
       (sisa waktu kualitas dihitung dari umur makanan tanpa waktu tempuh, agar tidak
       meniadakan komponen waktu tempuh)
       (skor terkecil dikunjungi lebih dulu).
    5. Setiap perjalanan dicatat ke log (urut kronologis per kendaraan, diberi label sesi).

    Durasi makanan (umur makanan matang)
    ------------------------------------
    Makanan setiap sesi diproduksi dalam SATU batch masak, lalu didiamkan (pendinginan)
    sebelum pemuatan pertama sesi tersebut. Maka:
        waktu selesai masak = jam mulai pemuatan sesi - waktu pendinginan
                            = 07:30 - 20 menit = 07:10   (Sesi 1, nilai default)
        durasi makanan      = waktu siap santap (selesai unloading) - waktu selesai masak
    Durasi ini terus bertambah untuk setiap trip berikutnya dalam sesi yang sama, dan
    dibandingkan dengan batas waktu kritis 180 menit (yang sudah termasuk waktu pendinginan).

    Keluaran
    --------
    (kendaraan_logistik, info_sesi) dengan info_sesi = {'Sesi 1': {'mulai', 'selesai_masak'}, ...}
    """
    kecepatan_m_per_menit = p["kecepatan_kmj"] * 1000 / 60
    loading_per_porsi = p["loading_detik"] / 60
    unloading_per_porsi = p["unloading_detik"] / 60
    mulai_operasional = jam_ke_menit(p["jam_mulai"], 450)
    jam_makan_default = jam_ke_menit(p["jam_makan_default"], 570)
    proporsi_sesi_2 = p.get("proporsi_sesi_2", 0.5)

    def waktu_tempuh(a, b):
        return 0.0 if a == b else jarak[(a, b)] / kecepatan_m_per_menit

    # (0) Pisahkan pesanan menjadi antrean Sesi 1 (Jam Makan 1) dan Sesi 2 (Jam Makan 2)
    antrean_sesi_1, antrean_sesi_2 = [], []
    for s in pesanan:
        porsi_total = int(s["porsi"])
        if porsi_total <= 0:
            continue
        deadline_1 = jam_ke_menit(s["jam_makan_1"], jam_makan_default)
        porsi_sesi_2 = 0
        if jam_makan_2_valid(s["jam_makan_1"], s.get("jam_makan_2"), jam_makan_default):
            porsi_sesi_2 = round(porsi_total * proporsi_sesi_2)
            if porsi_sesi_2 > 0:
                antrean_sesi_2.append({"nama": s["id"], "porsi": porsi_sesi_2, "deadline": jam_ke_menit(s["jam_makan_2"])})
        if porsi_total - porsi_sesi_2 > 0:
            antrean_sesi_1.append({"nama": s["id"], "porsi": porsi_total - porsi_sesi_2, "deadline": deadline_1})

    kendaraan_logistik = {
        k["id"]: {**k, "lokasi": id_sppg, "waktu": mulai_operasional, "trip": 0, "urutan": 0, "log": []}
        for k in kendaraan_logistik_cfg
    }

    kendaraan_aktif = [k for k, m in kendaraan_logistik.items() if m["kapasitas"] > 0]
    if not kendaraan_aktif:
        return kendaraan_logistik, {}

    def catat(mobil, **data):
        mobil["urutan"] += 1
        mobil["log"].append({"kendaraan": mobil["id"], "jenis": mobil["jenis"], "urutan": mobil["urutan"], **data})

    def pulang(mobil, sesi, tipe):
        """Mencatat perjalanan kembali ke SPPG (untuk muat ulang atau selesai bertugas pada sesi tersebut)."""
        berangkat = mobil["waktu"]
        tiba = berangkat + waktu_tempuh(mobil["lokasi"], id_sppg)
        catat(mobil, sesi=sesi, trip=mobil["trip"], tipe=tipe, asal=mobil["lokasi"], tujuan=id_sppg, porsi=0, muatan=0,
              berangkat=berangkat, tiba=tiba, selesai=tiba, deadline=None, durasi_makanan=None,
              status_waktu="-", status_kualitas="-", jarak_m=jarak.get((mobil["lokasi"], id_sppg), 0.0))
        mobil["waktu"], mobil["lokasi"] = tiba, id_sppg

    def jalankan_sesi(sesi, antrean, mulai_sesi):
        """Simulasi CVRPTW untuk satu sesi jam makan. Mengembalikan waktu selesai masak sesi tersebut."""
        selesai_masak = mulai_sesi - p["pendinginan_menit"]  # Titik nol umur makanan pada sesi ini
        dok_siap = mulai_sesi  # Waktu dok muat SPPG kembali kosong
        for mobil in kendaraan_logistik.values():  # Kendaraan baru boleh bekerja setelah sesi dimulai
            mobil["waktu"] = max(mobil["waktu"], mulai_sesi)
        antrean.sort(key=lambda x: (x["deadline"], -x["porsi"]))

        batas_iterasi = 10_000
        while any(x["porsi"] > 0 for x in antrean) and batas_iterasi > 0:
            batas_iterasi -= 1

            # (1) Pilih kendaraan yang paling awal menganggur (kendaraan berkapasitas 0 tidak dijadwalkan)
            m_id = min(kendaraan_aktif, key=lambda k: (kendaraan_logistik[k]["waktu"], k))
            mobil = kendaraan_logistik[m_id]
            kapasitas = mobil["kapasitas"]

            # (2) Kembali ke SPPG terlebih dahulu bila kendaraan masih di sekolah (skenario multi-trip)
            if mobil["lokasi"] != id_sppg:
                pulang(mobil, sesi, "Kembali")

            # (3) Pemuatan (loading) dengan aturan kapasitas, split-delivery, dan maksimal titik singgah
            sisa, muatan = kapasitas, []
            for x in antrean:
                if x["porsi"] <= 0:
                    continue
                if len(muatan) >= p["maks_singgah"]:
                    break
                if x["porsi"] <= sisa:
                    diambil = x["porsi"]
                elif x["porsi"] > kapasitas and sisa == kapasitas:
                    diambil = kapasitas  # split-delivery: kendaraan kosong mengangkut penuh
                else:
                    continue
                muatan.append({"nama": x["nama"], "jumlah": diambil, "deadline": x["deadline"]})
                sisa -= diambil
                x["porsi"] -= diambil
                if sisa == 0:
                    break

            total_muatan = kapasitas - sisa
            mulai_loading = max(mobil["waktu"], dok_siap)
            selesai_loading = mulai_loading + total_muatan * loading_per_porsi
            dok_siap = selesai_loading
            mobil["trip"] += 1
            catat(mobil, sesi=sesi, trip=mobil["trip"], tipe="Muat", asal=id_sppg, tujuan=id_sppg, porsi=total_muatan,
                  muatan=total_muatan, berangkat=mulai_loading, tiba=selesai_loading, selesai=selesai_loading,
                  deadline=None, durasi_makanan=None, status_waktu="-", status_kualitas="-", jarak_m=0.0)
            mobil["waktu"] = selesai_loading
            muatan_di_kendaraan = total_muatan

            # (4) Penentuan urutan singgah dengan skor heuristik multi-objektif
            belum = muatan.copy()
            while belum:
                posisi = mobil["lokasi"]

                def skor(s):
                    wt = waktu_tempuh(posisi, s["nama"])
                    sisa_deadline = max(0, s["deadline"] - mobil["waktu"])
                    # Umur makanan dihitung TANPA waktu tempuh (wt), agar komponen jarak (0,3 x wt)
                    # tidak terhapus oleh komponen kualitas (-0,3 x wt) sehingga jarak tetap berpengaruh
                    umur = mobil["waktu"] + p["parkir_menit"] + s["jumlah"] * unloading_per_porsi - selesai_masak
                    sisa_kualitas = max(0, p["batas_kritis_menit"] - umur)
                    return BOBOT_WAKTU * wt + BOBOT_DEADLINE * sisa_deadline + BOBOT_KUALITAS * sisa_kualitas

                belum.sort(key=skor)
                drop = belum.pop(0)

                berangkat = mobil["waktu"]
                tiba = berangkat + waktu_tempuh(posisi, drop["nama"])
                selesai = tiba + p["parkir_menit"] + drop["jumlah"] * unloading_per_porsi
                durasi_makanan = selesai - selesai_masak  # sejak makanan sesi ini selesai dimasak

                catat(mobil, sesi=sesi, trip=mobil["trip"], tipe="Antar", asal=posisi, tujuan=drop["nama"],
                      porsi=drop["jumlah"], muatan=muatan_di_kendaraan, berangkat=berangkat, tiba=tiba, selesai=selesai,
                      deadline=drop["deadline"], durasi_makanan=round(durasi_makanan, 1),
                      status_waktu="Tepat Waktu" if tiba <= drop["deadline"] else "Terlambat",
                      status_kualitas="Aman" if durasi_makanan <= p["batas_kritis_menit"] else "Berisiko Menurun",
                      jarak_m=jarak.get((posisi, drop["nama"]), 0.0))
                muatan_di_kendaraan -= drop["jumlah"]
                mobil["waktu"], mobil["lokasi"] = selesai, drop["nama"]

        # (5) Seluruh kendaraan kembali ke SPPG setelah tugas sesi ini selesai
        for mobil in kendaraan_logistik.values():
            if mobil["lokasi"] != id_sppg:
                pulang(mobil, sesi, "Selesai")
        return selesai_masak

    # Eksekusi Sesi 1 (Jam Makan 1)
    info_sesi = {}
    if antrean_sesi_1:
        info_sesi["Sesi 1"] = {"mulai": mulai_operasional,
                               "selesai_masak": jalankan_sesi("Sesi 1", antrean_sesi_1, mulai_operasional)}

    # Eksekusi Sesi 2 (Jam Makan 2): dimulai pada waktu mulai pemuatan Sesi 2 (asumsi),
    # atau menunggu hingga seluruh kendaraan kembali ke SPPG dari Sesi 1
    if antrean_sesi_2:
        kendaraan_siap = max(kendaraan_logistik[k]["waktu"] for k in kendaraan_aktif)
        mulai_sesi_2 = max(jam_ke_menit(p.get("jam_mulai_sesi_2"), 660), kendaraan_siap)
        info_sesi["Sesi 2"] = {"mulai": mulai_sesi_2,
                               "selesai_masak": jalankan_sesi("Sesi 2", antrean_sesi_2, mulai_sesi_2)}
    return kendaraan_logistik, info_sesi


def jalankan_skenario_rute(sppg, df_sekolah, kendaraan_logistik_cfg, param):
    """
    Menjalankan matriks jarak + CVRPTW untuk satu SPPG dan sekumpulan sekolah.
    df_sekolah wajib memiliki kolom: id, lat_sekolah, lon_sekolah, porsi, jam_makan_1, jam_makan_2.
    """
    lokasi = ((sppg["nama"], sppg["lat"], sppg["lon"]),) + tuple(
        (r.id, float(r.lat_sekolah), float(r.lon_sekolah)) for r in df_sekolah.itertuples()
    )
    try:
        matriks = {**bangun_matriks_jarak(lokasi), "garis_lurus": None}
    except JaringanJalanTidakTersedia as e:  # seluruh server Overpass gagal -> cadangan garis lurus
        matriks = {**matriks_garis_lurus(lokasi), "garis_lurus": str(e)}
    pesanan = [{"id": r.id, "porsi": int(r.porsi), "jam_makan_1": r.jam_makan_1, "jam_makan_2": r.jam_makan_2}
               for r in df_sekolah.itertuples()]
    kendaraan_logistik, info_sesi = jalankan_cvrptw(sppg["nama"], pesanan, matriks["jarak"], kendaraan_logistik_cfg, param)
    return {"kendaraan_logistik": kendaraan_logistik, "info_sesi": info_sesi, "lokasi": lokasi, **matriks}


def tambah_jarak_jalan(df_sekolah, hasil, id_sppg):
    """
    Menambahkan kolom 'jarak_jalan_m' = jarak tempuh riil SPPG -> sekolah melalui jaringan jalan
    (rute terpendek Dijkstra + jarak akses ke titik jalan terdekat), diambil dari matriks jarak.
    Nilai ini SAMA dengan kolom 'Jarak (km)' pada Log Perjalanan untuk perjalanan yang
    berangkat langsung dari SPPG ke sekolah tersebut.
    """
    df_sekolah["jarak_jalan_m"] = [hasil["jarak"][(id_sppg, sid)] for sid in df_sekolah["id"]]
    return df_sekolah


def metrik_jarak(df_sekolah, label_sekolah):
    """Baris metrik jumlah sekolah + rata-rata jarak jalan riil ke SPPG + jumlah sekolah di luar radius."""
    k = st.columns(3)
    k[0].metric(label_sekolah, len(df_sekolah))
    k[1].metric("Rata-rata jarak ke SPPG", format_km(df_sekolah["jarak_jalan_m"].mean()),
                help="Rata-rata jarak tempuh riil dari SPPG ke setiap sekolah.")
    k[2].metric(f"Sekolah di luar radius {MAKS_RADIUS_METER / 1000:.0f} km", int((df_sekolah["jarak_m"] > MAKS_RADIUS_METER).sum()),
                help="Radius layanan 6 km diukur sebagai jarak lurus dari titik SPPG.")


def ringkasan_per_sekolah(kendaraan_logistik):
    """Merangkum hasil pengiriman per sekolah (kendaraan, kunjungan, porsi & siap santap per sesi, status) dari log CVRPTW."""
    data = {}
    for mobil in kendaraan_logistik.values():
        for l in mobil["log"]:
            if l["tipe"] != "Antar":
                continue
            d = data.setdefault(l["tujuan"], {"kendaraan": [], "kunjungan": 0, "porsi_diterima": 0, "tiba": [],
                                              "selesai": [], "durasi": [], "waktu": [], "kualitas": [],
                                              "porsi_sesi": {}, "selesai_sesi": {}})
            if l["kendaraan"] not in d["kendaraan"]:
                d["kendaraan"].append(l["kendaraan"])
            d["kunjungan"] += 1
            d["porsi_diterima"] += l["porsi"]
            d["porsi_sesi"][l["sesi"]] = d["porsi_sesi"].get(l["sesi"], 0) + l["porsi"]
            d["selesai_sesi"][l["sesi"]] = max(d["selesai_sesi"].get(l["sesi"], 0), l["selesai"])
            d["tiba"].append(l["tiba"])
            d["selesai"].append(l["selesai"])
            d["durasi"].append(l["durasi_makanan"])
            d["waktu"].append(l["status_waktu"])
            d["kualitas"].append(l["status_kualitas"])
    hasil = {}
    for sid, d in data.items():
        hasil[sid] = {
            "Kendaraan": ", ".join(d["kendaraan"]),
            "Kunjungan": d["kunjungan"],
            "Porsi Diterima": d["porsi_diterima"],
            "Porsi Sesi 1": d["porsi_sesi"].get("Sesi 1", 0), "Porsi Sesi 2": d["porsi_sesi"].get("Sesi 2", 0),
            "Siap Santap Sesi 1": menit_ke_jam(d["selesai_sesi"].get("Sesi 1")),
            "Siap Santap Sesi 2": menit_ke_jam(d["selesai_sesi"].get("Sesi 2")),
            "Tiba Pertama": menit_ke_jam(min(d["tiba"])),
            "Siap Santap Terakhir": menit_ke_jam(max(d["selesai"])),
            "Durasi Makanan Maks (menit)": max(d["durasi"]),
            "Status Waktu": "⚠️ Terlambat" if "Terlambat" in d["waktu"] else "✅ Tepat Waktu",
            "Status Kualitas": "⚠️ Berisiko Menurun" if "Berisiko Menurun" in d["kualitas"] else "✅ Aman",
        }
    return hasil


# =====================================================================================
# BAGIAN 6 : ALGORITMA CPMP (OPTIMASI LOKASI-ALOKASI) + PERBANDINGAN DENGAN KONDISI SAAT INI
# =====================================================================================
@st.cache_data(show_spinner=False)
def jalankan_cpmp(df, nama_sppg, kapasitas, radius):
    """
    CPMP terapan (Greedy Heuristic Allocation) untuk satu SPPG yang lokasinya tetap.

    1. Seluruh sekolah unik di Kota Bandung dihitung jaraknya (Haversine) ke SPPG,
       lalu diurutkan dari yang terdekat.
    2. Sekolah diambil satu per satu selama:
         - berada di dalam radius layanan (<= 6 km), dan
         - total porsi tidak melampaui kapasitas produksi SPPG (2.500 / 3.000 porsi).
    3. Ketika penambahan sekolah berikutnya menyebabkan overcapacity, klaster DIKUNCI
       (break) dan sekolah sisanya tidak lagi dipertimbangkan.

    Return: (kandidat, ringkasan)
        kandidat  : DataFrame seluruh sekolah terurut jarak + kolom 'keputusan' dan 'terpilih'
        ringkasan : dict (total porsi, jumlah sekolah, sekolah pemicu penguncian klaster, dll.)
    """
    sppg = info_sppg(df, nama_sppg)

    # Kumpulan sekolah unik. Bila satu sekolah tercatat di beberapa baris (dilayani >1 SPPG),
    # dipakai porsi terbesar agar beban tidak dihitung ganda.
    sppg_dkpp = df.groupby("kunci_sekolah")["nama_sppg"].apply(lambda s: sorted(set(s)))
    kandidat = df.sort_values("porsi", ascending=False).drop_duplicates("kunci_sekolah").copy()
    kandidat["sppg_dkpp"] = kandidat["kunci_sekolah"].map(sppg_dkpp)
    kandidat["jarak_m"] = haversine_vektor(sppg["lat"], sppg["lon"], kandidat["lat_sekolah"], kandidat["lon_sekolah"])
    kandidat = kandidat.sort_values(["jarak_m", "sekolah"]).reset_index(drop=True)

    total, dikunci, pemicu = 0, False, None
    keputusan, terpilih, akumulasi = [], [], []
    for row in kandidat.itertuples():
        if row.porsi <= 0:
            putusan, pilih = "Porsi bernilai 0", False
        elif row.jarak_m > radius:
            putusan, pilih = f"Di luar radius layanan {radius / 1000:.0f} km", False
        elif dikunci:
            putusan, pilih = "Klaster sudah dikunci (kapasitas penuh)", False
        elif row.porsi > kapasitas:
            putusan, pilih = "Porsi sekolah melebihi kapasitas SPPG", False
        elif total + row.porsi > kapasitas:
            dikunci, pemicu = True, {"sekolah": row.sekolah, "porsi": row.porsi, "jarak_m": row.jarak_m, "total": total}
            putusan, pilih = "Pemicu penguncian klaster (break) — melebihi kapasitas", False
        else:
            total += row.porsi
            putusan, pilih = "✅ Terpilih", True
        keputusan.append(putusan)
        terpilih.append(pilih)
        akumulasi.append(total)

    kandidat["keputusan"] = keputusan
    kandidat["terpilih"] = terpilih
    kandidat["akumulasi_porsi"] = akumulasi
    ringkasan = {
        "total_porsi": total,
        "jumlah_sekolah": int(kandidat["terpilih"].sum()),
        "pemicu": pemicu,
        "radius_terjauh_m": float(kandidat.loc[kandidat["terpilih"], "jarak_m"].max()) if total else 0.0,
    }
    return kandidat, ringkasan


def bandingkan_dkpp_cpmp(df, nama_sppg, kandidat):
    """
    Membandingkan kondisi saat ini dengan hasil CPMP untuk SPPG yang sama.

    Kategori:
        'Sama'       : sekolah penerima saat ini dan juga terpilih CPMP
        'Hanya CPMP' : sekolah baru hasil CPMP (saat ini dilayani SPPG lain)
        'Hanya DKPP' : sekolah pada kondisi saat ini yang tidak terpilih CPMP (beserta alasannya)
    """
    dkpp = df[df["nama_sppg"] == nama_sppg].copy()
    cpmp = kandidat[kandidat["terpilih"]].copy()
    kunci_dkpp, kunci_cpmp = set(dkpp["kunci_sekolah"]), set(cpmp["kunci_sekolah"])

    # --- Sama ---
    sama = cpmp[cpmp["kunci_sekolah"].isin(kunci_dkpp)].copy()

    # --- Hanya CPMP: siapa yang melayani sekolah ini saat ini? ---
    baru = cpmp[~cpmp["kunci_sekolah"].isin(kunci_dkpp)].copy()
    jarak_asal = df.groupby("kunci_sekolah")["jarak_m"].min()
    baru["sppg_dkpp_saat_ini"] = baru["sppg_dkpp"].apply(lambda s: ", ".join(singkat(x) for x in s))
    baru["jarak_ke_sppg_dkpp_m"] = baru["kunci_sekolah"].map(jarak_asal)

    # --- Hanya DKPP: alasan tidak terpilih + SPPG alternatif terdekat ---
    lepas = dkpp[~dkpp["kunci_sekolah"].isin(kunci_cpmp)].copy()
    alasan = kandidat.set_index("kunci_sekolah")["keputusan"]
    lepas["alasan"] = lepas["kunci_sekolah"].map(alasan).fillna("-")
    semua_sppg = daftar_sppg_unik(df)
    semua_sppg = semua_sppg[semua_sppg["nama_sppg"] != nama_sppg]
    alternatif, jarak_alt = [], []
    for r in lepas.itertuples():
        d = haversine_vektor(r.lat_sekolah, r.lon_sekolah, semua_sppg["lat_sppg"], semua_sppg["lon_sppg"])
        i = int(np.argmin(d))
        alternatif.append(singkat(semua_sppg.iloc[i]["nama_sppg"]))
        jarak_alt.append(float(d[i]))
    lepas["sppg_alternatif"] = alternatif
    lepas["jarak_alternatif_m"] = jarak_alt

    return {"dkpp": dkpp, "cpmp": cpmp, "sama": sama, "baru": baru, "lepas": lepas}


def narasi_analisis(perbandingan, ringkasan, kapasitas, radius):
    """Menyusun paragraf analisis otomatis perbedaan kondisi saat ini vs hasil CPMP."""
    dkpp, cpmp = perbandingan["dkpp"], perbandingan["cpmp"]
    sama, baru, lepas = perbandingan["sama"], perbandingan["baru"], perbandingan["lepas"]
    porsi_dkpp, porsi_cpmp = int(dkpp["porsi"].sum()), int(cpmp["porsi"].sum())
    n_dkpp, n_cpmp = len(dkpp), len(cpmp)
    teks = []

    # 1. Beban kondisi saat ini terhadap kapasitas
    if porsi_dkpp > kapasitas:
        status = f"**melebihi kapasitas** produksi {format_angka(kapasitas)} porsi sebesar **{format_angka(porsi_dkpp - kapasitas)} porsi** (*overcapacity*)"
    else:
        status = f"masih **di bawah kapasitas** {format_angka(kapasitas)} porsi (utilisasi {porsi_dkpp / kapasitas:.0%})"
    luar = int((dkpp["jarak_m"] > radius).sum())
    teks.append(
        f"**Kondisi saat ini** memuat **{n_dkpp} sekolah** dengan total **{format_angka(porsi_dkpp)} porsi**, yang {status}. "
        f"Sekolah terjauh berjarak **{format_km(dkpp['jarak_m'].max())}**"
        + (f", dan **{luar} sekolah berada di luar radius layanan {radius / 1000:.0f} km**." if luar else ", seluruhnya masih di dalam radius layanan.")
    )

    # 2. Hasil CPMP
    if n_cpmp:
        kalimat = (
            f"**Hasil CPMP** membentuk klaster **{n_cpmp} sekolah** dengan total **{format_angka(porsi_cpmp)} porsi** "
            f"(utilisasi {porsi_cpmp / kapasitas:.0%}) dalam radius terjauh **{format_km(ringkasan['radius_terjauh_m'])}**."
        )
        if ringkasan["pemicu"]:
            pm = ringkasan["pemicu"]
            kalimat += (
                f" Klaster dikunci ketika algoritma mengevaluasi **{pm['sekolah']}** ({format_angka(pm['porsi'])} porsi, "
                f"{format_km(pm['jarak_m'])}) karena {format_angka(pm['total'])} + {format_angka(pm['porsi'])} "
                f"> {format_angka(kapasitas)} porsi."
            )
        teks.append(kalimat)
    else:
        teks.append("**Hasil CPMP** tidak menemukan sekolah yang memenuhi batas radius dan kapasitas.")

    # 3. Irisan dan perbedaan
    persen = f" ({len(sama) / n_dkpp:.0%} dari kondisi saat ini)" if n_dkpp else ""
    teks.append(f"**Sekolah yang sama** pada kedua skenario: **{len(sama)} sekolah**{persen}.")
    if len(baru):
        lebih_dekat = int((baru["jarak_m"] < baru["jarak_ke_sppg_dkpp_m"]).sum())
        teks.append(
            f"**Sekolah baru (hanya CPMP): {len(baru)} sekolah** ({format_angka(baru['porsi'].sum())} porsi). "
            f"Sekolah-sekolah ini saat ini dilayani oleh SPPG lain; **{lebih_dekat} di antaranya lebih dekat** "
            f"ke SPPG ini dibandingkan ke SPPG yang melayaninya saat ini."
        )
    if len(lepas):
        n_radius = int(lepas["alasan"].str.contains("radius").sum())
        n_kapasitas = len(lepas) - n_radius
        teks.append(
            f"**Sekolah yang dilepas (hanya kondisi saat ini): {len(lepas)} sekolah** ({format_angka(lepas['porsi'].sum())} porsi) — "
            + " dan ".join(x for x in [f"{n_radius} karena berada di luar radius layanan" if n_radius else "",
                                        f"{n_kapasitas} karena kuota kapasitas klaster sudah penuh" if n_kapasitas else ""] if x)
            + ". "
            f"Sekolah-sekolah ini perlu dialihkan ke SPPG lain; rekomendasi SPPG terdekat tersedia pada tabel di bawah."
        )
    # 4. Perbandingan jarak rata-rata
    if n_cpmp and n_dkpp:
        r_dkpp, r_cpmp = dkpp["jarak_m"].mean(), cpmp["jarak_m"].mean()
        arah = "lebih pendek" if r_cpmp < r_dkpp else "lebih panjang"
        teks.append(
            f"**Rata-rata jarak garis lurus** sekolah ke SPPG: kondisi saat ini **{format_km(r_dkpp)}** vs CPMP **{format_km(r_cpmp)}** "
            f"({arah} {format_km(abs(r_dkpp - r_cpmp))}). CPMP memprioritaskan kedekatan, sehingga klaster menjadi lebih padat."
        )
    return teks


# =====================================================================================
# BAGIAN 7 : KOMPONEN SIDEBAR
# =====================================================================================
def panel_pilih_sppg(df, halaman):
    """Selectbox pemilihan SPPG (default: SPPG studi kasus Sukajadi Pasteur)."""
    st.sidebar.header("🏢 1. Pilih Area Layanan")
    daftar = sorted(df["nama_sppg"].dropna().unique().tolist())
    studi_kasus = "SPPG Kota Bandung Sukajadi Pasteur"
    indeks = daftar.index(studi_kasus) if studi_kasus in daftar else 0
    return st.sidebar.selectbox("Pilih SPPG Sasaran:", daftar, index=indeks, key=f"{halaman}_sppg")


def panel_kapasitas_sppg(halaman):
    """Radio pemilihan kapasitas produksi SPPG (khusus modul CPMP)."""
    st.sidebar.header("🏭 2. Kapasitas Produksi SPPG")
    kapasitas = st.sidebar.radio(
        "Kapasitas produksi harian:",
        list(PILIHAN_KAPASITAS_SPPG),
        format_func=lambda k: f"{format_angka(k)} porsi",
        key=f"{halaman}_kapasitas",
        horizontal=True,
    )
    st.sidebar.caption(PILIHAN_KAPASITAS_SPPG[kapasitas])
    st.sidebar.caption(f"📏 Radius layanan maksimal: **{MAKS_RADIUS_METER / 1000:.0f} km**")
    return kapasitas


def panel_kendaraan_logistik(halaman, nomor):
    """Input jumlah, jenis, dan kapasitas setiap kendaraan logistik."""
    st.sidebar.header(f"🚚 {nomor}. Kendaraan Logistik")
    st.sidebar.caption(
        "Pilih jenis kendaraan, lalu geser kapasitas muatan di dalam rentang yang tersedia untuk jenis tersebut."
    )
    jumlah = st.sidebar.number_input("Jumlah kendaraan", 1, MAKS_JUMLAH_KENDARAAN, 2, key=f"{halaman}_jumlah_kendaraan")
    kendaraan_logistik = []
    for i in range(int(jumlah)):
        warna = WARNA_KENDARAAN[i]
        with st.sidebar.expander(f"{warna['emoji']} Kendaraan {i + 1} (rute {warna['nama'].lower()})", expanded=True):
            jenis = st.selectbox("Jenis kendaraan", list(JENIS_KENDARAAN), key=f"{halaman}_jenis_{i}")
            spek = JENIS_KENDARAAN[jenis]
            nilai_awal = (600 if i == 0 else 300) if jenis == "Blind Van" else spek["default"]
            kapasitas = st.slider(
                f"Kapasitas muatan (rentang {format_angka(spek['min'])}–{format_angka(spek['max'])} porsi)",
                spek["min"], spek["max"], nilai_awal, step=spek["step"],
                key=f"{halaman}_kapasitas_{i}_{jenis}",  # kunci berganti saat jenis diganti -> slider di-reset
            )
        kendaraan_logistik.append({
            "id": f"Kendaraan {i + 1}", "jenis": jenis, "kapasitas": int(kapasitas),
            "warna": warna["hex"], "emoji": warna["emoji"],
        })
    return kendaraan_logistik


def panel_parameter(halaman, nomor):
    """Parameter operasional distribusi (nilai default dari hasil survei lapangan)."""
    st.sidebar.header(f"⏱️ {nomor}. Parameter Operasional")
    d = PARAMETER_DEFAULT
    with st.sidebar.expander("Ubah parameter (opsional)", expanded=False):
        st.caption("Nilai awal mengikuti hasil survei.")
        jam_mulai = st.time_input("Waktu mulai pemuatan pertama", time(7, 30), step=300, key=f"{halaman}_jam_mulai")
        kecepatan = st.number_input("Kecepatan rata-rata (km/jam)", 5, 60, d["kecepatan_kmj"], key=f"{halaman}_kecepatan")
        loading = st.number_input("Waktu loading per porsi (detik)", 0.0, 10.0, d["loading_detik"], 0.01, key=f"{halaman}_loading")
        unloading = st.number_input("Waktu unloading per porsi (detik)", 0.0, 10.0, d["unloading_detik"], 0.01, key=f"{halaman}_unloading")
        parkir = st.number_input("Waktu parkir & manuver per sekolah (menit)", 0, 30, d["parkir_menit"], key=f"{halaman}_parkir")
        pendinginan = st.number_input("Waktu pendinginan makanan (menit)", 0, 60, d["pendinginan_menit"], key=f"{halaman}_pendinginan")
        batas = st.number_input("Batas waktu kritis kualitas makanan (menit)", 30, 300, d["batas_kritis_menit"], key=f"{halaman}_batas")
        singgah = st.number_input("Maksimal titik singgah per trip", 1, 10, d["maks_singgah"], key=f"{halaman}_singgah")
        jam_default = st.time_input("Jam makan (bila data kosong)", time(9, 30), step=300, key=f"{halaman}_jam_default")
        st.markdown("**Sesi Jam Makan 2 (sesi siang)**")
        proporsi = st.slider("Porsi sesi siang (% dari jumlah siswa)", 0, 100, int(d["proporsi_sesi_2"] * 100), 5,
                             key=f"{halaman}_proporsi_sesi_2",
                             help="Hanya untuk sekolah yang memiliki Jam Makan 2 (mis. SD kelas 4-6, SMP/SMA kelas siang).")
        jam_sesi_2 = st.time_input("Waktu mulai pemuatan Sesi 2", time(11, 0), step=300, key=f"{halaman}_jam_sesi_2")
    return {
        "jam_mulai": jam_mulai.strftime("%H:%M"), "kecepatan_kmj": float(kecepatan),
        "loading_detik": float(loading), "unloading_detik": float(unloading),
        "parkir_menit": float(parkir), "pendinginan_menit": float(pendinginan),
        "batas_kritis_menit": float(batas), "maks_singgah": int(singgah),
        "jam_makan_default": jam_default.strftime("%H:%M"),
        "proporsi_sesi_2": proporsi / 100, "jam_mulai_sesi_2": jam_sesi_2.strftime("%H:%M"),
    }


def tombol_jalankan(halaman, cfg):
    """
    Tombol eksekusi. Optimasi baru dihitung setelah tombol ditekan, sehingga pengguna dapat
    memilih seluruh parameter terlebih dahulu. Konfigurasi terakhir disimpan di session_state.
    """
    st.sidebar.markdown("---")
    if st.sidebar.button("Jalankan Optimasi", type="primary", width="stretch", key=f"{halaman}_jalankan"):
        st.session_state[f"cfg_{halaman}"] = cfg
    aktif = st.session_state.get(f"cfg_{halaman}")
    if aktif is not None and aktif != cfg:
        st.warning(
            "⚠️ Parameter di sidebar telah diubah, tetapi belum dijalankan. Hasil di bawah masih memakai parameter "
            "sebelumnya — klik **Jalankan Optimasi** untuk memperbarui."
        )
    return aktif


def label_perjalanan(nomor, l):
    """Label satu perjalanan pada panel Kontrol Kendaraan (nomor urut, jam berangkat-tiba, asal ➜ tujuan)."""
    jam = f"🕒 {menit_ke_jam(l['berangkat'])}–{menit_ke_jam(l['tiba'])}"
    if l["tipe"] == "Antar":
        return f"{nomor:02d}. {jam} · {singkat(l['asal'])} ➜ **{l['tujuan']}** ({l['porsi']} porsi)"
    if l["tipe"] == "Kembali":
        return f"{nomor:02d}. {jam} · {singkat(l['asal'])} ➜ SPPG *(kembali muat Trip {l['trip'] + 1})*"
    return f"{nomor:02d}. {jam} · {singkat(l['asal'])} ➜ SPPG *(selesai {l['sesi']})*"


def panel_kontrol_kendaraan(kendaraan_logistik, kunci):
    """
    Panel filter rute. Daftar perjalanan setiap kendaraan ditampilkan URUT KRONOLOGIS
    (dikelompokkan per Sesi dan Trip), lengkap dengan asal dan tujuan. Centang/hilangkan centang
    untuk menampilkan/menyembunyikan perjalanan tertentu dari peta.
    """
    st.sidebar.markdown("---")
    st.sidebar.header("🎛️ Kontrol Kendaraan")
    st.sidebar.caption("Perjalanan diurutkan sesuai waktu keberangkatan.")
    terpilih, kendaraan_tampil = set(), []
    for vid, mobil in kendaraan_logistik.items():
        perjalanan = [l for l in mobil["log"] if l["tipe"] != "Muat"]
        if not perjalanan:
            st.sidebar.caption(f"{mobil['emoji']} {vid} tidak digunakan (seluruh pesanan sudah terangkut).")
            continue
        tampil = st.sidebar.checkbox(
            f"{mobil['emoji']} Tampilkan rute {vid} — {mobil['jenis']} ({format_angka(mobil['kapasitas'])} porsi)",
            value=True, key=f"{kunci}_{vid}_tampil",
        )
        if not tampil:
            continue
        kendaraan_tampil.append(vid)
        with st.sidebar.expander(f"Filter perjalanan {vid} ({len(perjalanan)} perjalanan)"):
            semua = st.checkbox("Pilih semua perjalanan", value=True, key=f"{kunci}_{vid}_semua")
            trip_aktif = None
            for nomor, l in enumerate(perjalanan, start=1):
                if (l["sesi"], l["trip"]) != trip_aktif:
                    trip_aktif = (l["sesi"], l["trip"])
                    st.markdown(f"**{l['sesi']} · Trip {l['trip']}**")
                if st.checkbox(label_perjalanan(nomor, l), value=semua, key=f"{kunci}_{vid}_{l['urutan']}_{int(semua)}"):
                    terpilih.add((vid, l["urutan"]))

    st.sidebar.markdown("---")
    st.sidebar.header("🖌️ Opsi Tampilan Peta")
    opsi = {
        "tebal": st.sidebar.toggle("Ketebalan garis sesuai muatan kendaraan", True, key=f"{kunci}_opsi_tebal",
                                   help="Semakin banyak muatan kendaraan, semakin tebal garis trip."),
        "panah": st.sidebar.toggle("Panah arah perjalanan", True, key=f"{kunci}_opsi_panah"),
        "semut": st.sidebar.toggle("Animasi aliran rute", True, key=f"{kunci}_opsi_semut",
                                   help="Garis putus-putus bergerak searah perjalanan kendaraan."),
        "kelurahan": st.sidebar.toggle("Batas wilayah Kelurahan", True, key=f"{kunci}_opsi_kelurahan",
                                       help="Menampilkan batas Kelurahan yang memuat SPPG/sekolah atau dilalui rute "
                                            "yang sedang tampil. Arahkan kursor ke wilayah untuk melihat namanya."),
    }
    return terpilih, kendaraan_tampil, opsi


# =====================================================================================
# BAGIAN 8 : VISUALISASI PETA (FOLIUM)
# =====================================================================================
def tampilkan_legenda(item):
    """Legenda berwarna di atas peta. item: list (warna_hex, teks, bentuk['penanda'|'garis'|'garis_putus'|'lingkaran'])."""
    potongan = []
    for warna, teks, bentuk in item:
        if bentuk == "garis":
            chip = f"<span style='display:inline-block;width:30px;height:7px;background:{warna};border:1px solid #222;border-radius:4px'></span>"
        elif bentuk == "garis_putus":
            chip = (f"<span style='display:inline-block;width:30px;height:5px;border:1px solid #222;border-radius:3px;"
                    f"background:repeating-linear-gradient(90deg,{warna} 0 6px,transparent 6px 10px)'></span>")
        elif bentuk == "lingkaran":
            chip = f"<span style='display:inline-block;width:16px;height:16px;border:2px dashed {warna};border-radius:50%'></span>"
        else:
            chip = (f"<span style='display:inline-block;width:14px;height:14px;background:{warna};border:1px solid #333;"
                    f"border-radius:50% 50% 50% 0;transform:rotate(-45deg)'></span>")
        potongan.append(f"<span style='display:inline-flex;align-items:center;gap:6px;margin-right:16px'>{chip}{teks}</span>")
    st.markdown(f"<div style='display:flex;flex-wrap:wrap;row-gap:6px;font-size:0.9rem;margin:4px 0 8px'>{''.join(potongan)}</div>",
                unsafe_allow_html=True)


def popup_html(judul, baris):
    """Membuat isi popup HTML berbentuk tabel kecil."""
    isi = "".join(f"<tr><td style='padding:2px 8px 2px 0;color:#555'>{k}</td><td><b>{v}</b></td></tr>" for k, v in baris.items())
    return f"<div style='min-width:260px;font-size:13px'><b style='font-size:14px'>{judul}</b><hr style='margin:4px 0'><table>{isi}</table></div>"


def buat_peta_dasar(sppg):
    """Peta dasar OpenStreetMap (sama untuk modul CVRPTW dan CPMP) + penanda SPPG berwarna biru."""
    peta = folium.Map(location=[sppg["lat"], sppg["lon"]], zoom_start=14, tiles="OpenStreetMap", control_scale=True)
    folium.Marker(
        [sppg["lat"], sppg["lon"]],
        tooltip=f"🏭 {sppg['nama']}",
        popup=folium.Popup(popup_html(sppg["nama"], {"Tipe": "SPPG (Dapur)", "Yayasan": sppg["yayasan"],
                                                     "Kecamatan": sppg["kecamatan"], "Alamat": sppg["alamat"]}), max_width=360),
        icon=folium.Icon(color="blue", icon="utensils", prefix="fa"),
        z_index_offset=1000,
    ).add_to(peta)
    return peta


def tambah_rute(peta, hasil, terpilih, kendaraan_tampil, opsi):
    """Menggambar rute setiap kendaraan: garis tepi gelap + garis berwarna cerah + panah + animasi aliran."""
    for vid in kendaraan_tampil:
        mobil = hasil["kendaraan_logistik"][vid]
        warna = mobil["warna"]
        grup = folium.FeatureGroup(name=f"{mobil['emoji']} Rute {vid} ({mobil['jenis']})")
        for l in mobil["log"]:
            if l["tipe"] == "Muat" or (vid, l["urutan"]) not in terpilih:
                continue
            koordinat = hasil["geom"].get((l["asal"], l["tujuan"]))
            if not koordinat or len(koordinat) < 2:
                continue
            antar = l["tipe"] == "Antar"
            tebal = (4 + 6 * l["muatan"] / mobil["kapasitas"]) if (antar and opsi["tebal"]) else (5 if antar else 3)

            if antar:
                info = {
                    "Sesi / Trip / Urutan": f"{l['sesi']} / Trip {l['trip']} / #{l['urutan']}",
                    "Dari": singkat(l["asal"]), "Ke": l["tujuan"],
                    "Muatan di kendaraan": f"{l['muatan']} porsi", "Diturunkan": f"{l['porsi']} porsi",
                    "Berangkat": menit_ke_jam(l["berangkat"]), "Tiba": menit_ke_jam(l["tiba"]),
                    "Siap santap": menit_ke_jam(l["selesai"]), "Deadline (jam makan)": menit_ke_jam(l["deadline"]),
                    "Durasi makanan (sejak selesai masak)": f"{str(l['durasi_makanan']).replace('.', ',')} menit",
                    "Status": f"{l['status_waktu']} · Kualitas {l['status_kualitas']}",
                    "Jarak tempuh": f"{format_km(l['jarak_m'])}",
                }
            else:
                info = {
                    "Sesi / Trip / Urutan": f"{l['sesi']} / Trip {l['trip']} / #{l['urutan']}", "Dari": singkat(l["asal"]),
                    "Ke": "SPPG", "Aktivitas": "Kembali untuk muat ulang" if l["tipe"] == "Kembali" else f"Selesai {l['sesi']}",
                    "Berangkat": menit_ke_jam(l["berangkat"]), "Tiba": menit_ke_jam(l["tiba"]),
                    "Jarak tempuh": f"{format_km(l['jarak_m'])}",
                }
            tooltip = folium.Tooltip(popup_html(f"{mobil['emoji']} {vid} — {mobil['jenis']}", info))

            # (a) Garis tepi gelap agar warna cerah kontras di atas peta
            tepi = folium.PolyLine(koordinat, color="#111111", weight=tebal + 3, opacity=0.55)
            tepi.add_to(grup)
            # (b) Garis utama berwarna cerah (animasi aliran untuk perjalanan antar)
            if antar and opsi["semut"]:
                plugins.AntPath(koordinat, color=warna, pulse_color="#FFFFFF", weight=tebal, opacity=1,
                                delay=1000, dash_array=[14, 26], tooltip=tooltip).add_to(grup)
            else:
                folium.PolyLine(koordinat, color=warna, weight=tebal, opacity=0.95,
                                dash_array=None if antar else "8 10", tooltip=tooltip).add_to(grup)
            # (c) Panah arah di sepanjang garis
            if opsi["panah"]:
                plugins.PolyLineTextPath(
                    tepi, "        ►        ", repeat=True, offset=6,
                    attributes={"fill": "#111111", "stroke": "#FFFFFF", "stroke-width": "1",
                                "font-weight": "bold", "font-size": "18"},
                ).add_to(grup)
        grup.add_to(peta)


TINGGI_PETA_PX, LEBAR_PETA_PX = 680, 950


def hitung_pusat_dan_zoom(batas):
    """
    Menghitung titik tengah dan level zoom agar seluruh titik (SPPG & sekolah) terlihat.
    (Dihitung manual karena fit_bounds bawaan Folium dapat salah ukur saat peta dirender di Streamlit.)
    """
    lats, lons = [b[0] for b in batas], [b[1] for b in batas]
    pusat = [(min(lats) + max(lats)) / 2, (min(lons) + max(lons)) / 2]
    rentang_lat = max(max(lats) - min(lats), 1e-4) * 1.25  # 25% ruang tepi
    rentang_lon = max(max(lons) - min(lons), 1e-4) * 1.25
    zoom_lon = math.log2(LEBAR_PETA_PX / 256 * 360 / rentang_lon)
    zoom_lat = math.log2(TINGGI_PETA_PX / 256 * 360 / (rentang_lat / math.cos(math.radians(pusat[0]))))
    return pusat, int(max(10, min(17, math.floor(min(zoom_lon, zoom_lat)))))


class AturTampilanAwal(MacroElement):
    """Script kecil yang menerapkan ulang pusat & zoom setelah peta siap (mencegah peta 'terlalu jauh' saat render awal)."""
    _template = Template("""
        {% macro script(this, kwargs) %}
        {{ this._parent.get_name() }}.whenReady(function () {
            var peta = {{ this._parent.get_name() }};
            setTimeout(function () { peta.invalidateSize(); peta.setView({{ this.pusat }}, {{ this.zoom }}); }, 400);
        });
        {% endmacro %}
    """)

    def __init__(self, pusat, zoom):
        super().__init__()
        self._name = "AturTampilanAwal"
        self.pusat, self.zoom = json.dumps(pusat), int(zoom)


def tampilkan_peta(peta, batas, kunci):
    """Mengatur pusat & zoom ke seluruh titik, menambahkan kontrol layer, lalu merender peta di Streamlit."""
    folium.LayerControl(collapsed=True).add_to(peta)
    pusat, zoom = hitung_pusat_dan_zoom(batas)
    peta.location, peta.options["zoom"] = pusat, zoom
    AturTampilanAwal(pusat, zoom).add_to(peta)
    st_folium(peta, height=TINGGI_PETA_PX, use_container_width=True, returned_objects=[],
              center=pusat, zoom=zoom, key=kunci)


# =====================================================================================
# BAGIAN 9 : TABEL HASIL
# =====================================================================================
def tabel_log_perjalanan(kendaraan_logistik, info_sesi, param, kunci):
    """
    Log operasional seluruh kendaraan. Dapat diurutkan:
        - Jam (seluruh kendaraan) : semua aktivitas digabung & diurut dari jam mulai paling awal (default)
        - Per kendaraan           : Kendaraan 1 dahulu, lalu Kendaraan 2, dst. (masing-masing kronologis)
    Kolom waktu dipisah agar jelas:
        - Mulai Muat / Selesai Muat : hanya diisi pada baris aktivitas Loading di SPPG
        - Berangkat / Tiba          : diisi pada baris perjalanan (antar, kembali, selesai)
        - Siap Santap               : waktu selesai unloading di sekolah
    """
    muat = lambda l: l["tipe"] == "Muat"

    # Pilihan urutan tabel: berdasarkan jam (gabungan seluruh kendaraan) atau per kendaraan
    mode_urut = st.radio(
        "Urutkan log berdasarkan:", ["🕒 Jam", "🚚 Per kendaraan"],
        horizontal=True, key=f"{kunci}_urut_log",
        help="Jam yang dipakai: Mulai Muat untuk aktivitas loading, Berangkat untuk aktivitas perjalanan.",
    )
    semua_log = [(mobil, l) for mobil in kendaraan_logistik.values() for l in mobil["log"]]
    if mode_urut.startswith("🕒"):
        # Jam mulai aktivitas (l['berangkat'] = Mulai Muat / Berangkat); bila sama, urut per kendaraan & urutan
        semua_log.sort(key=lambda x: (round(x[1]["berangkat"], 4), x[1]["kendaraan"], x[1]["urutan"]))

    baris = []
    for no, (mobil, l) in enumerate(semua_log, start=1):
        aktivitas = {"Muat": "📦 Loading di SPPG", "Antar": "🚚 Antar ke sekolah",
                     "Kembali": "↩️ Kembali ke SPPG (muat ulang)", "Selesai": f"🏁 Selesai {l['sesi']} (pulang)"}[l["tipe"]]
        baris.append({
            "No": no,
            "Jam Mulai": menit_ke_jam(l["berangkat"]),
            "Kendaraan": f"{mobil['emoji']} {l['kendaraan']}", "Jenis": l["jenis"], "Sesi": l["sesi"],
            "Trip": l["trip"], "Urutan": l["urutan"],
            "Aktivitas": aktivitas,
            "Dari": singkat(l["asal"]) if not muat(l) else "-",
            "Ke": singkat(l["tujuan"]) if not muat(l) else singkat(l["asal"]),
            "Porsi": l["porsi"],
            "Mulai Muat": menit_ke_jam(l["berangkat"]) if muat(l) else "-",
            "Selesai Muat": menit_ke_jam(l["tiba"]) if muat(l) else "-",
            "Berangkat": menit_ke_jam(l["berangkat"]) if not muat(l) else "-",
            "Tiba": menit_ke_jam(l["tiba"]) if not muat(l) else "-",
            "Siap Santap": menit_ke_jam(l["selesai"]) if l["tipe"] == "Antar" else "-",
            "Deadline": menit_ke_jam(l["deadline"]),
            "Durasi Makanan (menit)": ("-" if l["durasi_makanan"] is None
                                       else f"{l['durasi_makanan']:.1f}".replace(".", ",")),
            "Status Waktu": l["status_waktu"],
            "Status Kualitas": l["status_kualitas"],
            "Jarak (km)": round(l["jarak_m"] / 1000, 2),
        })
    st.dataframe(pd.DataFrame(baris), hide_index=True, width="stretch")
    teks_sesi = "; ".join(f" **{sesi}** selesai dimasak pukul **{menit_ke_jam(v['selesai_masak'])}** "
                          f"(mulai muat {menit_ke_jam(v['mulai'])} − pendinginan {param['pendinginan_menit']:.0f} menit)"
                          for sesi, v in info_sesi.items())
    st.caption(
        f"**Durasi Makanan** = Siap Santap − waktu selesai masak."
        f"{teks_sesi}. Durasi makanan terus bertambah pada trip berikutnya dalam sesi yang sama. "
        f"Status kualitas *Aman* bila durasi ≤ {param['batas_kritis_menit']:.0f} menit.  \n"
        "**Jarak (km)** = jarak tempuh riil melalui jaringan jalan untuk perjalanan pada baris tersebut, yaitu dari titik "
        "*Dari* ke titik *Ke* (bukan selalu dari SPPG)."
    )


def tabel_daftar_sekolah(df_sekolah, ringkasan, kolom_ekstra=None):
    """Daftar sekolah sasaran beserta hasil pengiriman CVRPTW."""
    baris = []
    for i, r in enumerate(df_sekolah.itertuples(), start=1):
        rk = ringkasan.get(r.id, {})
        data = {
            "No": i, "Nama Sekolah": r.sekolah, "Alamat": r.alamat_sekolah,
            "Jumlah Porsi": int(r.porsi),
            "Jarak ke SPPG (km)": round(r.jarak_jalan_m / 1000, 2),
            "Jam Makan 1": r.jam_makan_1,
            "Jam Makan 2": r.jam_makan_2 if jam_makan_2_valid(r.jam_makan_1, r.jam_makan_2) else "-",
        }
        for kol in (kolom_ekstra or []):
            data[kol[0]] = getattr(r, kol[1])
        data.update({
            "Kendaraan": rk.get("Kendaraan", "-"), "Kunjungan": rk.get("Kunjungan", 0),
            "Porsi Sesi 1": rk.get("Porsi Sesi 1", 0), "Porsi Sesi 2": rk.get("Porsi Sesi 2", 0),
            "Siap Santap Sesi 1": rk.get("Siap Santap Sesi 1", "-"), "Siap Santap Sesi 2": rk.get("Siap Santap Sesi 2", "-"),
            "Durasi Makanan Maks (menit)": rk.get("Durasi Makanan Maks (menit)"),
            "Status Waktu": rk.get("Status Waktu", "-"), "Status Kualitas": rk.get("Status Kualitas", "-"),
        })
        baris.append(data)
    st.dataframe(pd.DataFrame(baris), hide_index=True, width="stretch",
                 column_config={"Durasi Makanan Maks (menit)": st.column_config.NumberColumn(format="%.1f")})
    st.caption("Deadline pengantaran **Sesi 1** memakai **Jam Makan 1** dan **Sesi 2** memakai **Jam Makan 2**. Sekolah yang "
               "memiliki Jam Makan 2 dibagi menjadi dua titik permintaan sesuai persentase porsi sesi siang pada "
               "**Parameter Operasional**.")


def tabel_matriks_waktu(hasil, kecepatan_kmj):
    """Matriks waktu tempuh (menit) antar-lokasi."""
    ids = [l[0] for l in hasil["lokasi"]]
    kec = kecepatan_kmj * 1000 / 60
    data = [[0.0 if a == b else round(hasil["jarak"][(a, b)] / kec, 1) for b in ids] for a in ids]
    label = [singkat(x) for x in ids]
    st.dataframe(pd.DataFrame(data, index=label, columns=label), width="stretch")
    if hasil["tanpa_jalan"]:
        st.caption(f"⚠️ {len(hasil['tanpa_jalan'])} pasangan lokasi tidak terhubung jaringan jalan sehingga memakai jarak garis lurus.")


def metrik_rute(hasil, total_porsi):
    """Baris metrik ringkas hasil CVRPTW."""
    antar = [l for m in hasil["kendaraan_logistik"].values() for l in m["log"] if l["tipe"] == "Antar"]
    jumlah_trip = sum(m["trip"] for m in hasil["kendaraan_logistik"].values())
    tepat = sum(l["status_waktu"] == "Tepat Waktu" for l in antar)
    aman = sum(l["status_kualitas"] == "Aman" for l in antar)
    selesai = max((l["tiba"] for m in hasil["kendaraan_logistik"].values() for l in m["log"]), default=None)
    k = st.columns(5)
    k[0].metric("Total porsi diantar", format_angka(total_porsi))
    k[1].metric("Jumlah trip", jumlah_trip)
    k[2].metric("Pengantaran tepat waktu", f"{tepat}/{len(antar)}")
    k[3].metric("Kualitas makanan aman", f"{aman}/{len(antar)}")
    k[4].metric("Seluruh kendaraan selesai", menit_ke_jam(selesai))


def legenda_rute(kendaraan_logistik):
    """Item legenda untuk rute kendaraan."""
    item = [(m["warna"], f"{m['emoji']} {vid} — {m['jenis']} ({format_angka(m['kapasitas'])} porsi)", "garis")
            for vid, m in kendaraan_logistik.items()]
    item.append(("#9E9E9E", "Perjalanan kembali ke SPPG (garis putus-putus)", "garis_putus"))
    return item


def peringatan_garis_lurus(hasil):
    """Peringatan bila jaringan jalan gagal diunduh sehingga perhitungan memakai jarak garis lurus."""
    if hasil.get("garis_lurus"):
        st.warning(
            "⚠️ **Server OpenStreetMap (Overpass) sedang penuh**, sehingga jaringan jalan untuk area ini belum dapat "
            f"diunduh dalam batas waktu {BATAS_WAKTU_UNDUH_DETIK} detik. Sementara ini perhitungan memakai **jarak "
            f"garis lurus × {str(FAKTOR_JALAN_GARIS_LURUS).replace('.', ',')}** dan rute digambar lurus. "
            "Klik **Jalankan Optimasi** lagi beberapa saat kemudian untuk memakai jaringan jalan riil.\n\n"
            f"Detail: {hasil['garis_lurus']}"
        )


def cek_kapasitas_kendaraan(kendaraan_logistik_cfg):
    """Menghentikan halaman bila seluruh kendaraan berkapasitas 0 porsi (tidak ada yang dapat mengangkut)."""
    if all(k["kapasitas"] <= 0 for k in kendaraan_logistik_cfg):
        st.error("❌ Seluruh kendaraan logistik berkapasitas **0 porsi**. Atur kapasitas minimal satu kendaraan "
                 "lebih dari 0 pada menu **Kendaraan Logistik**, lalu klik **Jalankan Optimasi** kembali.")
        return False
    nol = [k["id"] for k in kendaraan_logistik_cfg if k["kapasitas"] <= 0]
    if nol:
        st.info(f"ℹ️ {', '.join(nol)} berkapasitas 0 porsi sehingga tidak dijadwalkan.")
    return True


def petunjuk_awal(langkah):
    """Petunjuk sebelum optimasi dijalankan."""
    st.info("⬅️**Atur parameter di sidebar terlebih dahulu**, lalu klik **Jalankan Optimasi**.\n\n" +
            "\n".join(f"{i}. {t}" for i, t in enumerate(langkah, start=1)))


# =====================================================================================
# BAGIAN 10 : HALAMAN
# =====================================================================================
def render_home_page(df):
    st.title("🍱 Optimasi Logistik Program Makan Bergizi Gratis (MBG) Studi Kasus: Kota Bandung")
    st.markdown("Silakan pilih modul analitik yang ingin Anda jalankan:")

    k = st.columns(4)
    k[0].metric("Jumlah SPPG", format_angka(df["nama_sppg"].nunique()))
    k[1].metric("Baris data sekolah penerima", format_angka(len(df)))
    k[2].metric("Total porsi harian", format_angka(df["porsi"].sum()))
    k[3].metric("Kecamatan", format_angka(df["kecamatan_sppg"].nunique()))
    st.caption("Sumber data: DKPP Kota Bandung versi 11 September 2026 (hasil prapemrosesan `Data_Logistik_MBG_Final.csv`).")
    st.markdown("<br>", unsafe_allow_html=True)

    kiri, kanan = st.columns(2)
    with kiri:
        st.success("### 🚚 Optimasi Rute (CVRPTW)")
        st.write(
            "Modul ini menyusun rute dan jadwal distribusi harian kendaraan logistik dari SPPG ke sekolah sasaran "
            "penerima MBG pada **kondisi saat ini**. Pengguna memilih **jenis dan kapasitas kendaraan** terlebih dahulu. "
            "Algoritma memperhatikan waktu tempuh jalan riil, jam makan siswa (*time windows*), kualitas makanan "
            "matang (maks. 180 menit), sesi jam makan (Jam Makan 1 & Jam Makan 2), *split-delivery*, serta *multi-trip*."
        )
        st.button("Jalankan Modul Optimasi Rute", on_click=go_to_cvrptw, width="stretch", type="primary")
    with kanan:
        st.info("### 📍 Optimasi Lokasi-Alokasi (CPMP)")
        st.write(
            "Modul ini mencari klaster sekolah sasaran baru untuk sebuah SPPG berdasarkan **kapasitas produksi "
            "(2.500 atau 3.000 porsi)** dan radius layanan (maks. 6 km). Hasilnya **dibandingkan dengan kondisi "
            "saat ini** (sekolah yang sama, baru, dan dilepas), lalu divalidasi melalui simulasi rute kendaraan."
        )
        st.button("Jalankan Modul Lokasi-Alokasi", on_click=go_to_cpmp, width="stretch", type="primary")


def render_cvrptw_page(df):
    st.button("⬅️ Kembali ke Menu Utama", on_click=go_to_home)
    st.title("🚚 Dashboard Optimasi Rute dengan Algoritma CVRPTW")
    st.caption("Sekolah sasaran mengikuti kondisi saat ini (data DKPP Kota Bandung versi 11 September 2026).")

    # ---------------- Sidebar: input ----------------
    nama_sppg = panel_pilih_sppg(df, "cvrptw")
    kendaraan_logistik_cfg = panel_kendaraan_logistik("cvrptw", 2)
    param = panel_parameter("cvrptw", 3)
    cfg = tombol_jalankan("cvrptw", {"sppg": nama_sppg, "kendaraan_logistik": kendaraan_logistik_cfg, "param": param})
    if cfg is None:
        petunjuk_awal(["Pilih SPPG pada menu **Pilih Area Layanan**.",
                       "Tentukan jumlah, jenis, dan kapasitas kendaraan pada menu **Kendaraan Logistik**.",
                       "(Opsional) Sesuaikan **Parameter Operasional**.",
                       "Klik **Jalankan Optimasi**."])
        return

    # ---------------- Komputasi ----------------
    if not cek_kapasitas_kendaraan(cfg["kendaraan_logistik"]):
        return
    sppg = info_sppg(df, cfg["sppg"])
    df_sekolah = df[df["nama_sppg"] == cfg["sppg"]].reset_index(drop=True).copy()
    df_sekolah["id"] = buat_id_unik(df_sekolah["sekolah"].tolist())
    try:
        with st.spinner(f"Mengambil jaringan jalan & menyusun matriks waktu tempuh untuk {cfg['sppg']}... "
                        "(area yang baru pertama kali dihitung dapat memakan waktu beberapa menit)"):
            hasil = jalankan_skenario_rute(sppg, df_sekolah, cfg["kendaraan_logistik"], cfg["param"])
    except Exception as e:  # mis. koneksi ke server OpenStreetMap gagal
        st.error(f"❌ Gagal menyusun rute: {e}")
        return
    ringkasan = ringkasan_per_sekolah(hasil["kendaraan_logistik"])
    peringatan_garis_lurus(hasil)
    df_sekolah = tambah_jarak_jalan(df_sekolah, hasil, sppg["nama"])

    # ---------------- Sidebar: kontrol kendaraan ----------------
    terpilih, kendaraan_tampil, opsi = panel_kontrol_kendaraan(hasil["kendaraan_logistik"], f"cvrptw_{hash_konfigurasi(cfg)}")

    # ---------------- Konten utama ----------------
    st.subheader(f"Area Layanan: {sppg['nama']}")
    st.caption(f"🏛️ {sppg['yayasan']} · 📍 {sppg['alamat']} · Kecamatan {sppg['kecamatan']}")
    total_porsi = int(df_sekolah["porsi"].sum())
    metrik_jarak(df_sekolah, "Sekolah sasaran (kondisi saat ini)")
    metrik_rute(hasil, total_porsi)
    if total_porsi > 2500:
        st.warning(f"Beban produksi kondisi saat ini ({format_angka(total_porsi)} porsi) melebihi kapasitas standar SPPG 2.500 porsi.")

    tampilkan_legenda([(WARNA_IKON_HEX["blue"], "SPPG", "penanda"), (WARNA_IKON_HEX["green"], "Sekolah sasaran", "penanda")]
                      + legenda_rute(hasil["kendaraan_logistik"]))

    peta = buat_peta_dasar(sppg)
    grup_sekolah = folium.FeatureGroup(name="🎓 Sekolah Sasaran")
    for r in df_sekolah.itertuples():
        rk = ringkasan.get(r.id, {})
        folium.Marker(
            [r.lat_sekolah, r.lon_sekolah], tooltip=f"🎓 {r.sekolah}",
            popup=folium.Popup(popup_html(r.sekolah, {
                "Alamat": r.alamat_sekolah, "Jumlah porsi": r.porsi,
                "Jarak ke SPPG": format_km(r.jarak_jalan_m),
                "Jam makan 1 / 2": f"{r.jam_makan_1} / {r.jam_makan_2 if jam_makan_2_valid(r.jam_makan_1, r.jam_makan_2) else '-'}",
                "Porsi sesi 1 / 2": f"{rk.get('Porsi Sesi 1', 0)} / {rk.get('Porsi Sesi 2', 0)}",
                "Kendaraan": rk.get("Kendaraan", "-"),
                "Siap santap sesi 1 / 2": f"{rk.get('Siap Santap Sesi 1', '-')} / {rk.get('Siap Santap Sesi 2', '-')}",
                "Status": f"{rk.get('Status Waktu', '-')} · {rk.get('Status Kualitas', '-')}",
            }), max_width=380),
            icon=folium.Icon(color="green", icon="graduation-cap", prefix="fa"),
        ).add_to(grup_sekolah)
    grup_sekolah.add_to(peta)
    batas = [(sppg["lat"], sppg["lon"])] + list(zip(df_sekolah["lat_sekolah"], df_sekolah["lon_sekolah"]))
    if opsi["kelurahan"]:
        tambah_batas_kelurahan(peta, batas, garis_rute_tampil(hasil, terpilih, kendaraan_tampil))
    tambah_rute(peta, hasil, terpilih, kendaraan_tampil, opsi)
    tampilkan_peta(peta, batas, kunci=f"peta_cvrptw_{hash_konfigurasi(cfg)}")

# ---------------- Tabel hasil ----------------
    st.markdown("---")
    st.header("Detail Hasil Optimasi")
    tab1, tab2, tab3 = st.tabs(["📋 Daftar Sekolah Sasaran", "🚚 Log Perjalanan Kendaraan", "⏱️ Matriks Waktu Tempuh (Menit)"])
    with tab1:
        tabel_daftar_sekolah(df_sekolah, ringkasan)
    with tab2:
        tabel_log_perjalanan(hasil["kendaraan_logistik"], hasil["info_sesi"], cfg["param"], "cvrptw")
    with tab3:
        tabel_matriks_waktu(hasil, cfg["param"]["kecepatan_kmj"])


def render_cpmp_page(df):
    st.button("⬅️ Kembali ke Menu Utama", on_click=go_to_home)
    st.title("📍 Dashboard Optimasi Lokasi-Alokasi dengan Algoritma CPMP")
    st.caption("Klaster sekolah sasaran hasil CPMP dibandingkan dengan kondisi saat ini (data DKPP Kota Bandung versi 11 September 2026).")

    # ---------------- Sidebar: input ----------------
    nama_sppg = panel_pilih_sppg(df, "cpmp")
    kapasitas = panel_kapasitas_sppg("cpmp")
    kendaraan_logistik_cfg = panel_kendaraan_logistik("cpmp", 3)
    param = panel_parameter("cpmp", 4)
    cfg = tombol_jalankan("cpmp", {"sppg": nama_sppg, "kapasitas": kapasitas, "kendaraan_logistik": kendaraan_logistik_cfg, "param": param})
    if cfg is None:
        petunjuk_awal(["Pilih SPPG pada menu **Pilih Area Layanan**.",
                       "Pilih kapasitas produksi SPPG (**2.500** atau **3.000** porsi) pada menu **Kapasitas Produksi SPPG**.",
                       "Tentukan jumlah, jenis, dan kapasitas kendaraan pada menu **Kendaraan Logistik**.",
                       "(Opsional) Sesuaikan **Parameter Operasional**.",
                       "Klik **Jalankan Optimasi**."])
        return

    # ---------------- Komputasi CPMP + perbandingan ----------------
    if not cek_kapasitas_kendaraan(cfg["kendaraan_logistik"]):
        return
    sppg = info_sppg(df, cfg["sppg"])
    kandidat, rk_cpmp = jalankan_cpmp(df, cfg["sppg"], cfg["kapasitas"], MAKS_RADIUS_METER)
    banding = bandingkan_dkpp_cpmp(df, cfg["sppg"], kandidat)
    df_cpmp = banding["cpmp"].reset_index(drop=True).copy()
    if df_cpmp.empty:
        st.error("CPMP tidak menemukan sekolah yang memenuhi batas radius dan kapasitas untuk SPPG ini.")
        return
    df_cpmp["id"] = buat_id_unik(df_cpmp["sekolah"].tolist())
    kunci_dkpp = set(banding["dkpp"]["kunci_sekolah"])
    df_cpmp["status_dkpp"] = np.where(df_cpmp["kunci_sekolah"].isin(kunci_dkpp), "Sama", "Hanya CPMP")
    df_cpmp["sppg_dkpp_teks"] = df_cpmp["sppg_dkpp"].apply(lambda s: ", ".join(singkat(x) for x in s))

    try:
        with st.spinner("Mengambil jaringan jalan & menyusun matriks waktu tempuh untuk klaster CPMP... "
                        "(area yang baru pertama kali dihitung dapat memakan waktu beberapa menit)"):
            hasil = jalankan_skenario_rute(sppg, df_cpmp, cfg["kendaraan_logistik"], cfg["param"])
    except Exception as e:
        st.error(f"❌ Gagal menyusun rute: {e}")
        return
    ringkasan = ringkasan_per_sekolah(hasil["kendaraan_logistik"])
    peringatan_garis_lurus(hasil)
    df_cpmp = tambah_jarak_jalan(df_cpmp, hasil, sppg["nama"])

    # ---------------- Sidebar: kontrol kendaraan ----------------
    terpilih, kendaraan_tampil, opsi = panel_kontrol_kendaraan(hasil["kendaraan_logistik"], f"cpmp_{hash_konfigurasi(cfg)}")

    # ---------------- Konten utama ----------------
    st.subheader(f"Area Layanan: {sppg['nama']}")
    st.caption(f"🏛️ {sppg['yayasan']} · 📍 {sppg['alamat']} · Kecamatan {sppg['kecamatan']}")
    porsi_dkpp, porsi_cpmp = int(banding["dkpp"]["porsi"].sum()), int(df_cpmp["porsi"].sum())
    k = st.columns(4)
    k[0].metric("Sekolah penerima MBG (Rekomendasi CPMP)", len(df_cpmp), delta=f"{len(df_cpmp) - len(banding['dkpp']):+d} vs saat ini", delta_color="off")
    k[1].metric("Porsi penyaluran MBG (Rekomendasi CPMP)", format_angka(porsi_cpmp), delta=f"Utilisasi {porsi_cpmp / cfg['kapasitas']:.0%}", delta_color="off")
    k[2].metric("Sekolah penerima MBG (Kondisi Saat Ini)", len(banding["dkpp"]))
    k[3].metric("Porsi penyaluran MBG (Kondisi Saat Ini)", format_angka(porsi_dkpp),
                delta=f"Utilisasi {porsi_dkpp / cfg['kapasitas']:.0%}", delta_color="inverse" if porsi_dkpp > cfg["kapasitas"] else "off")
    metrik_jarak(df_cpmp, "Sekolah klaster CPMP")
    metrik_rute(hasil, porsi_cpmp)

    tampilkan_legenda(
        [(WARNA_IKON_HEX["blue"], "SPPG", "penanda")]
        + [(WARNA_IKON_HEX[v["ikon"]], v["label"], "penanda") for v in KATEGORI_CPMP.values()]
        + [(WARNA_IKON_HEX["blue"], f"Radius layanan {MAKS_RADIUS_METER / 1000:.0f} km", "lingkaran")]
        + legenda_rute(hasil["kendaraan_logistik"])
    )

    peta = buat_peta_dasar(sppg)
    folium.Circle([sppg["lat"], sppg["lon"]], radius=MAKS_RADIUS_METER, color=WARNA_IKON_HEX["blue"], weight=2,
                  dash_array="6 8", fill=True, fill_opacity=0.04,
                  tooltip=f"Radius layanan {MAKS_RADIUS_METER / 1000:.0f} km").add_to(peta)
    grup = {kat: folium.FeatureGroup(name=f"🎓 {v['label']}") for kat, v in KATEGORI_CPMP.items()}
    for r in df_cpmp.itertuples():
        rk = ringkasan.get(r.id, {})
        info = {"Kategori": KATEGORI_CPMP[r.status_dkpp]["label"], "Alamat": r.alamat_sekolah, "Jumlah porsi": r.porsi,
                "Jarak ke SPPG": format_km(r.jarak_jalan_m), "SPPG saat ini": r.sppg_dkpp_teks,
                "Jam makan 1 / 2": f"{r.jam_makan_1} / {r.jam_makan_2 if jam_makan_2_valid(r.jam_makan_1, r.jam_makan_2) else '-'}",
                "Porsi sesi 1 / 2": f"{rk.get('Porsi Sesi 1', 0)} / {rk.get('Porsi Sesi 2', 0)}",
                "Kendaraan": rk.get("Kendaraan", "-"),
                "Siap santap sesi 1 / 2": f"{rk.get('Siap Santap Sesi 1', '-')} / {rk.get('Siap Santap Sesi 2', '-')}",
                "Status": f"{rk.get('Status Waktu', '-')} · {rk.get('Status Kualitas', '-')}"}
        folium.Marker([r.lat_sekolah, r.lon_sekolah], tooltip=f"🎓 {r.sekolah}",
                      popup=folium.Popup(popup_html(r.sekolah, info), max_width=380),
                      icon=folium.Icon(color=KATEGORI_CPMP[r.status_dkpp]["ikon"], icon="graduation-cap", prefix="fa"),
                      ).add_to(grup[r.status_dkpp])
    for r in banding["lepas"].itertuples():
        info = {"Kategori": KATEGORI_CPMP["Hanya DKPP"]["label"], "Alamat": r.alamat_sekolah, "Jumlah porsi": r.porsi,
                "Jarak garis lurus ke SPPG": format_km(r.jarak_m), "Alasan tidak terpilih": r.alasan,
                "SPPG alternatif terdekat": f"{r.sppg_alternatif} ({format_km(r.jarak_alternatif_m)})"}
        folium.Marker([r.lat_sekolah, r.lon_sekolah], tooltip=f"🎓 {r.sekolah}",
                      popup=folium.Popup(popup_html(r.sekolah, info), max_width=380),
                      icon=folium.Icon(color=KATEGORI_CPMP["Hanya DKPP"]["ikon"], icon="graduation-cap", prefix="fa"),
                      ).add_to(grup["Hanya DKPP"])
    for g in grup.values():
        g.add_to(peta)
    batas = ([(sppg["lat"], sppg["lon"])] + list(zip(df_cpmp["lat_sekolah"], df_cpmp["lon_sekolah"]))
             + list(zip(banding["lepas"]["lat_sekolah"], banding["lepas"]["lon_sekolah"])))
    if opsi["kelurahan"]:
        tambah_batas_kelurahan(peta, batas, garis_rute_tampil(hasil, terpilih, kendaraan_tampil))
    tambah_rute(peta, hasil, terpilih, kendaraan_tampil, opsi)
    tampilkan_peta(peta, batas, kunci=f"peta_cpmp_{hash_konfigurasi(cfg)}")

    # ---------------- Analisis perbandingan kondisi saat ini vs CPMP ----------------
    st.markdown("---")
    st.header("Analisis Perbandingan: Kondisi Saat Ini vs Hasil CPMP")
    k = st.columns(3)
    k[0].metric("🟢 Sama (saat ini & CPMP)", f"{len(banding['sama'])} sekolah", f"{format_angka(banding['sama']['porsi'].sum())} porsi", delta_color="off")
    k[1].metric("🟣 Baru (hanya CPMP)", f"{len(banding['baru'])} sekolah", f"{format_angka(banding['baru']['porsi'].sum())} porsi", delta_color="off")
    k[2].metric("⚫ Dilepas (hanya saat ini)", f"{len(banding['lepas'])} sekolah", f"{format_angka(banding['lepas']['porsi'].sum())} porsi", delta_color="off")
    for kalimat in narasi_analisis(banding, rk_cpmp, cfg["kapasitas"], MAKS_RADIUS_METER):
        st.markdown(f"- {kalimat}")

    t1, t2, t3 = st.tabs([f"🟢 Sama ({len(banding['sama'])})", f"🟣 Baru — hanya CPMP ({len(banding['baru'])})",
                          f"⚫ Dilepas — hanya saat ini ({len(banding['lepas'])})"])
    with t1:
        st.caption("Sekolah yang saat ini dilayani SPPG ini dan juga terpilih oleh algoritma CPMP.")
        st.dataframe(pd.DataFrame({
            "Nama Sekolah": banding["sama"]["sekolah"], "Alamat": banding["sama"]["alamat_sekolah"],
            "Jumlah Porsi": banding["sama"]["porsi"], "Jarak Garis Lurus ke SPPG (km)": (banding["sama"]["jarak_m"] / 1000).round(2),
        }), hide_index=True, width="stretch")
    with t2:
        st.caption("Sekolah yang direkomendasikan CPMP, tetapi saat ini dilayani oleh SPPG lain.")
        b = banding["baru"]
        st.dataframe(pd.DataFrame({
            "Nama Sekolah": b["sekolah"], "Alamat": b["alamat_sekolah"], "Jumlah Porsi": b["porsi"],
            "Jarak Garis Lurus ke SPPG ini (km)": (b["jarak_m"] / 1000).round(2),
            "SPPG saat ini": b["sppg_dkpp_saat_ini"],
            "Jarak Garis Lurus ke SPPG saat ini (km)": (b["jarak_ke_sppg_dkpp_m"] / 1000).round(2),
            "Selisih (km)": ((b["jarak_m"] - b["jarak_ke_sppg_dkpp_m"]) / 1000).round(2),
        }), hide_index=True, width="stretch")
        st.caption("Selisih negatif = sekolah lebih dekat ke SPPG ini dibandingkan ke SPPG yang melayaninya saat ini.")
    with t3:
        st.caption("Sekolah pada kondisi saat ini yang tidak terpilih CPMP, beserta alasan dan rekomendasi SPPG alternatif terdekat.")
        lp = banding["lepas"]
        st.dataframe(pd.DataFrame({
            "Nama Sekolah": lp["sekolah"], "Alamat": lp["alamat_sekolah"], "Jumlah Porsi": lp["porsi"],
            "Jarak Garis Lurus ke SPPG (km)": (lp["jarak_m"] / 1000).round(2), "Alasan Tidak Terpilih": lp["alasan"],
            "SPPG Alternatif Terdekat": lp["sppg_alternatif"],
            "Jarak Garis Lurus ke SPPG Alternatif (km)": (lp["jarak_alternatif_m"] / 1000).round(2),
        }), hide_index=True, width="stretch")
    st.caption("Jarak pada analisis perbandingan memakai **jarak garis lurus** (Haversine), sama seperti kriteria pada algoritma CPMP.")

    # ---------------- Tabel hasil ----------------
    st.markdown("---")
    st.header("Detail Hasil Optimasi")
    tab1, tab2, tab3, tab4 = st.tabs(["📋 Daftar Sekolah Sasaran (CPMP)", "🧮 Proses Seleksi CPMP",
                                      "🚚 Log Perjalanan Kendaraan", "⏱️ Matriks Waktu Tempuh (Menit)"])
    with tab1:
        df_cpmp["kategori_teks"] = df_cpmp["status_dkpp"].map({"Sama": "🟢 Sama dengan kondisi saat ini", "Hanya CPMP": "🟣 Baru (hanya CPMP)"})
        tabel_daftar_sekolah(df_cpmp, ringkasan, kolom_ekstra=[("Kategori", "kategori_teks"), ("SPPG saat ini", "sppg_dkpp_teks")])
    with tab2:
        st.caption("Sekolah diurutkan dari yang terdekat ke SPPG, lalu dipilih hingga kapasitas penuh "
                   "(klaster dikunci / *break*). Ditampilkan hingga 10 sekolah setelah titik break.")
        batas_baris = (kandidat["keputusan"].str.startswith("Pemicu")).idxmax() if rk_cpmp["pemicu"] else int(kandidat["terpilih"].sum())
        tampil = kandidat.iloc[: int(batas_baris) + 11]
        st.dataframe(pd.DataFrame({
            "Urutan": range(1, len(tampil) + 1), "Nama Sekolah": tampil["sekolah"], "Jarak Garis Lurus (m)": tampil["jarak_m"].round(1),
            "Jumlah Porsi": tampil["porsi"], "Akumulasi Porsi": tampil["akumulasi_porsi"], "Keputusan": tampil["keputusan"],
        }), hide_index=True, width="stretch")
    with tab3:
        tabel_log_perjalanan(hasil["kendaraan_logistik"], hasil["info_sesi"], cfg["param"], "cpmp")
    with tab4:
        tabel_matriks_waktu(hasil, cfg["param"]["kecepatan_kmj"])


# =====================================================================================
# BAGIAN 11 : ROUTER APLIKASI
# =====================================================================================
try:
    df_final = muat_dataset()
except FileNotFoundError:
    st.error(f"File {NAMA_FILE_DATASET} tidak ditemukan di folder {FOLDER_APLIKASI}.")
    st.stop()

if st.session_state.page == "home":
    render_home_page(df_final)
elif st.session_state.page == "cvrptw":
    render_cvrptw_page(df_final)
elif st.session_state.page == "cpmp":
    render_cpmp_page(df_final)
