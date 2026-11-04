import openpyxl, re
from collections import Counter, defaultdict

def norm(text):
    if not text: return ''
    t = str(text).lower()
    t = re.sub(r'[\u200b-\u200f\u2060]', '', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t

print("=== MEMERIKSA DUPLIKASI DATA PADA BERKAS HASIL EXPORT & BERKAS MENTAH ===")

# ─────────────────────────────────────────────────────────────────────────────
# 1. PERIKSA BERKAS MENTAH (Database SPPG Kota Bandung 3-11.xlsx)
# ─────────────────────────────────────────────────────────────────────────────
wb_raw = openpyxl.load_workbook('Database SPPG Kota Bandung 3-11.xlsx', read_only=True, data_only=True)
ws_raw = wb_raw['SPPG Ops Kota Bandung']

raw_sppgs = []
raw_sppg_numbers = []
raw_schools = []
raw_pairs = []
curr_sppg = None

for idx, r in enumerate(ws_raw.iter_rows(values_only=True), start=1):
    if idx <= 3: continue
    col0 = str(r[0] or '').strip()
    col1 = str(r[1] or '').strip()
    col16 = str(r[16] or '').strip()

    if 'operasional' in col0.lower() or 'beroperasional' in col0.lower(): continue
    if 'operasional' in col1.lower() or 'beroperasional' in col1.lower(): continue

    if col1 and not col1.startswith('SPPG Beroperasional') and col1.lower() != 'nama sppg':
        curr_sppg = col1
        raw_sppgs.append((idx, r[0], curr_sppg))
        if r[0] is not None:
            raw_sppg_numbers.append(r[0])

    if col16 and col16 not in ['-', '', 'None'] and not col16.lower().startswith('total') and col16.lower() != 'nama satuan pendidikan':
        if curr_sppg:
            raw_schools.append(col16)
            raw_pairs.append((curr_sppg, col16, r[18], r[23], idx))

wb_raw.close()

print(f"\n--- [1] BERKAS MENTAH (Database SPPG Kota Bandung 3-11.xlsx) ---")
print(f"Total entri SPPG terdaftar: {len(raw_sppgs)}")
print(f"Total baris sekolah terdaftar: {len(raw_pairs)}")

# A. Duplikasi Nama SPPG di Berkas Mentah
sppg_name_counts = Counter([s[2] for s in raw_sppgs])
sppg_norm_counts = Counter([norm(s[2]) for s in raw_sppgs])

dup_sppg = {k: v for k, v in sppg_name_counts.items() if v > 1}
dup_sppg_norm = {k: v for k, v in sppg_norm_counts.items() if v > 1}

print(f"\n>>> A. Duplikasi Nama SPPG:")
if dup_sppg:
    print(f"Ditemukan {len(dup_sppg)} nama SPPG yang muncul lebih dari 1 kali:")
    for name, cnt in dup_sppg.items():
        print(f"   * '{name}': muncul {cnt} kali")
        rows = [s for s in raw_sppgs if s[2] == name]
        for r in rows:
            print(f"       -> Baris Excel {r[0]}, Nomor di Sheet: {r[1]}")
else:
    print("Tidak ada duplikasi nama SPPG yang persis sama.")

if dup_sppg_norm and len(dup_sppg_norm) != len(dup_sppg):
    print(f"Catatan case-insensitive: ada perbedaan huruf kapital/spasi pada:")
    for k, v in dup_sppg_norm.items():
        if k not in dup_sppg:
            print(f"   * '{k}': muncul {v} kali dengan variasi penulisan")

# B. Duplikasi Nomor Urut SPPG (Kolom No.)
no_counts = Counter(raw_sppg_numbers)
dup_no = {k: v for k, v in no_counts.items() if v > 1}
if dup_no:
    print(f"\n>>> B. Duplikasi Nomor Urut SPPG (Kolom No):")
    print(f"Ditemukan {len(dup_no)} nomor urut yang dipakai lebih dari 1 SPPG:")
    for no, cnt in sorted(dup_no.items(), key=lambda x: x[0] if isinstance(x[0], (int, float)) else 999):
        names = [s[2] for s in raw_sppgs if s[1] == no]
        print(f"   * No {no} ({cnt}x): {names}")

# C. Duplikasi Pasangan (SPPG, Sekolah) di SPPG yang sama
pair_tuples = [(p[0], norm(p[1])) for p in raw_pairs]
pair_counts = Counter(pair_tuples)
dup_pairs_raw = {k: v for k, v in pair_counts.items() if v > 1}

print(f"\n>>> C. Duplikasi Sekolah di SPPG yang SAMA (Sekolah yang sama terdaftar 2x di dapur yang sama):")
if dup_pairs_raw:
    print(f"Ditemukan {len(dup_pairs_raw)} pasangan SPPG-Sekolah yang duplikat:")
    for (sppg, sch), cnt in sorted(dup_pairs_raw.items(), key=lambda x: -x[1]):
        print(f"   * [{cnt}x] SPPG: '{sppg}' | Sekolah: '{sch}'")
        matched_rows = [p for p in raw_pairs if p[0] == sppg and norm(p[1]) == sch]
        for m in matched_rows:
            print(f"        -> Baris Excel {m[4]}: Siswa={m[2]}, Tanggal={m[3]}")
else:
    print("Tidak ada sekolah yang tercatat ganda pada SPPG yang sama.")

# D. Sekolah yang Muncul di Lebih dari 1 SPPG Berbeda (Overlap / Multi-SPPG)
sch_to_sppgs = defaultdict(list)
for p in raw_pairs:
    sch_to_sppgs[norm(p[1])].append(p)

multi_sppg = {sch: lst for sch, lst in sch_to_sppgs.items() if len(set(x[0] for x in lst)) > 1}

print(f"\n>>> D. Sekolah yang Terdaftar di Lebih dari 1 SPPG BERBEDA (Multi-SPPG / Overlap):")
print(f"Total ada {len(multi_sppg)} nama sekolah yang terdaftar di beberapa SPPG berbeda.")
for sch, lst in sorted(multi_sppg.items(), key=lambda x: -len(set(y[0] for y in x[1])))[:20]:
    sppg_set = sorted(list(set(x[0] for x in lst)))
    print(f"   * Sekolah: '{sch}' ({len(sppg_set)} SPPG berbeda, total {len(lst)} baris):")
    for x in lst:
        print(f"        -> SPPG: '{x[0]}' (Baris {x[4]}, Siswa: {x[2]}, Tgl: {x[3]})")

print(f"\nTotal sekolah dengan nama yang sama muncul > 1 kali (apapun kondisinya): {len([k for k, v in sch_to_sppgs.items() if len(v) > 1])}")

# ─────────────────────────────────────────────────────────────────────────────
# 2. KHUSUS SEKOLAH FORMAL / NEGERI (SDN, SMPN, SMAN, SMKN, MTSN)
# ─────────────────────────────────────────────────────────────────────────────
print("\n" + "="*70)
print("=== ANALISIS SEKOLAH FORMAL/NEGERI YANG MULTI-SPPG (POTENSI TUMPANG TINDIH) ===")
print("="*70)

negeri_multi = {}
for sch, lst in sch_to_sppgs.items():
    sppg_distinct = set(x[0] for x in lst)
    if len(sppg_distinct) > 1:
        s_low = sch.lower().strip()
        if any(s_low.startswith(p) for p in ['sdn', 'sd negeri', 'smpn', 'smp negeri', 'sman', 'sma negeri', 'smkn', 'smk negeri', 'mtsn', 'man', 'sdi', 'smp', 'sma', 'smk', 'sd ']):
            negeri_multi[sch] = lst

print(f"\nDitemukan {len(negeri_multi)} Sekolah Formal yang terdaftar di lebih dari 1 SPPG:")
for sch, lst in sorted(negeri_multi.items(), key=lambda x: -len(set(y[0] for y in x[1]))):
    sppgs = sorted(list(set(x[0] for x in lst)))
    print(f"\n[!] Sekolah: '{sch.upper()}' (Tersebar di {len(sppgs)} SPPG):")
    for x in lst:
        print(f"      - SPPG: '{x[0]}'")
        print(f"        Baris Excel: {x[4]} | Siswa: {x[2]} | Mulai: {x[3]}")
