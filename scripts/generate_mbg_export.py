import os
import re
import csv
import io
import subprocess
from datetime import datetime, date
from collections import defaultdict
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# ─────────────────────────────────────────────────────────────────────────────
# KONSTANTA STYLING SELARAS DENGAN TEMPLATE RESMI (Versi 3.0)
# ─────────────────────────────────────────────────────────────────────────────
FILL_SPPG = PatternFill(start_color='FF1E3A8A', end_color='FF1E3A8A', fill_type='solid') # Biru tua
FILL_SASAN = PatternFill(start_color='FF065F46', end_color='FF065F46', fill_type='solid') # Hijau tua
FILL_GEN = PatternFill(start_color='FF1E3A8A', end_color='FF1E3A8A', fill_type='solid')

FONT_HEADER = Font(name='Calibri', size=10, bold=True, color='FFFFFFFF')
FONT_DATA = Font(name='Calibri', size=10, color='FF1F2937')

BORDER_THIN = Border(
    top=Side(style='thin', color='FFE5E7EB'),
    bottom=Side(style='thin', color='FFE5E7EB'),
    left=Side(style='thin', color='FFE5E7EB'),
    right=Side(style='thin', color='FFE5E7EB')
)

ALIGN_LEFT = Alignment(horizontal='left', vertical='center', wrap_text=True)
ALIGN_CENTER = Alignment(horizontal='center', vertical='center', wrap_text=True)
ALIGN_RIGHT = Alignment(horizontal='right', vertical='center', wrap_text=True)

# ─────────────────────────────────────────────────────────────────────────────
# HELPER FUNCTIONS
# ─────────────────────────────────────────────────────────────────────────────
def clean_str(val):
    if val is None:
        return ''
    s = str(val).strip()
    return re.sub(r'[\u200b-\u200f\u2060]', '', s)

def norm_name(text):
    if not text:
        return ''
    t = str(text).lower()
    t = re.sub(r'\(.*?\)', '', t)
    t = re.sub(r'[\u200b-\u200f\u2060]', '', t)
    t = re.sub(r'^[\'\-\s\.]+|[\'\-\s\.]+$', '', t)
    t = re.sub(r'\bsd\s+negeri\b', 'sdn', t)
    t = re.sub(r'\bsmp\s+negeri\b', 'smpn', t)
    t = re.sub(r'\bsma\s+negeri\b', 'sman', t)
    t = re.sub(r'\bsmk\s+negeri\b', 'smkn', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t

def strip_prefix(text):
    t = norm_name(text)
    t = re.sub(r'\b(pos paud|paud|tk|ra|tpa|kober|sps|sd|sdn|smp|smpn|sma|sman|smk|smkn|kota bandung|bandung)\b', '', t)
    return re.sub(r'[^a-z0-9]', '', t)

def is_fake_gudang(lat, lng):
    if lat is None or lng is None:
        return False
    return (-6.920 <= lat <= -6.914) and (107.623 <= lng <= 107.629)

def format_phone(val):
    if val is None or val == '':
        return ''
    s = str(val).strip()
    if s.endswith('.0'):
        s = s[:-2]
    s = re.sub(r'[^\d+]', '', s)
    if s.startswith('+62'):
        s = '0' + s[3:]
    elif s.startswith('62'):
        s = '0' + s[2:]
    elif s.startswith('8'):
        s = '0' + s
    return s

def sanitize_coord(val, is_lat=True):
    if val is None or val == '':
        return None
    try:
        f = float(str(val).replace(',', '.'))
        if is_lat:
            if abs(f) > 90:
                s = str(f).replace('.', '')
                if s.startswith('-6') or s.startswith('-7'):
                    f = float(s[:2] + '.' + s[2:])
            if -10.0 <= f <= -5.0:
                return round(f, 8)
        else:
            if abs(f) > 180:
                s = str(f).replace('.', '')
                if s.startswith('106') or s.startswith('107') or s.startswith('108'):
                    f = float(s[:3] + '.' + s[3:])
            if 105.0 <= f <= 110.0:
                return round(f, 8)
    except Exception:
        pass
    return None

def sanitize_int(val):
    if val is None or val == '' or str(val).strip() == '-':
        return 0
    try:
        f = float(str(val).replace(',', '.'))
        return int(f)
    except Exception:
        return 0

def format_date(val, default_date=''):
    if not val or str(val).strip() in ['-', '', 'None']:
        return default_date
    if isinstance(val, (datetime, date)):
        return val.strftime('%Y-%m-%d')
    s = str(val).strip()
    m = re.search(r'(\d{4})[-/](\d{1,2})[-/](\d{1,2})', s)
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    return default_date

def sanitize_formula(val):
    if val is None or val == '':
        return ''
    if isinstance(val, str) and re.match(r'^[=+\-@\t\r]', val):
        return f"'{val}"
    return val

# ─────────────────────────────────────────────────────────────────────────────
# 1. LOAD LOOKUPS DARI SUMBER MASTER
# ─────────────────────────────────────────────────────────────────────────────
print("1. Memuat kamus geolokasi master SPPG dan Sekolah...")
sppg_dict = {}
school_dict = {}
stripped_school_dict = {}
all_kelurahans = set()

# A. Ambil master sekolah valid dari git history (2.800+ sekolah dengan koordinat asli terverifikasi)
try:
    proc = subprocess.run(['git', 'show', '3b7e263~1:public/data/sekolah.csv'], capture_output=True, text=True, encoding='utf-8', errors='ignore')
    if proc.returncode == 0 and proc.stdout:
        reader = csv.DictReader(io.StringIO(proc.stdout))
        for r in reader:
            schn = norm_name(r['Nama Satuan Pendidikan'])
            lat = sanitize_coord(r.get('lattitude'), True)
            lng = sanitize_coord(r.get('Longitude'), False)
            if schn and lat and lng and not is_fake_gudang(lat, lng):
                item = {
                    'lat': lat, 'lng': lng,
                    'kec': r.get('Kecamatan'),
                    'kel': r.get('Kelurahan'),
                    'alamat': r.get('Alamat Lengkap') or r.get('Alamat')
                }
                school_dict[schn] = item
                sp = strip_prefix(schn)
                if sp and sp not in stripped_school_dict:
                    stripped_school_dict[sp] = item
                k = (r.get('Kelurahan') or '').strip()
                if k: all_kelurahans.add(k.lower())
        print(f"   Terload {len(school_dict)} sekolah dari arsip geocoded resmi.")
except Exception as e:
    print(f"   Peringatan: Gagal memuat arsip git sekolah.csv ({e})")

# B. MBG_Bandung_2026-11-04(1).xlsx
if os.path.exists('MBG_Bandung_2026-11-04(1).xlsx'):
    wb_mbg = openpyxl.load_workbook('MBG_Bandung_2026-11-04(1).xlsx', read_only=True, data_only=True)
    if 'Distribusi' in wb_mbg.sheetnames:
        for r in wb_mbg['Distribusi'].iter_rows(values_only=True):
            sn = norm_name(r[1])
            if sn and sn != 'nama sppg':
                if sn not in sppg_dict or not sppg_dict[sn].get('lat'):
                    sppg_dict[sn] = {
                        'lat': r[4], 'lng': r[5], 'kec': r[8], 'kel': r[9],
                        'alamat': r[3], 'yayasan': r[2], 'email': r[6], 'hp': r[7]
                    }
            schn = norm_name(r[10])
            lat = sanitize_coord(r[12], True)
            lng = sanitize_coord(r[13], False)
            if schn and schn != 'nama_sekolah' and lat and lng and not is_fake_gudang(lat, lng):
                item = {
                    'lat': lat, 'lng': lng, 'kec': r[14], 'kel': r[15],
                    'alamat': r[11]
                }
                if schn not in school_dict:
                    school_dict[schn] = item
                sp = strip_prefix(schn)
                if sp and sp not in stripped_school_dict:
                    stripped_school_dict[sp] = item
    wb_mbg.close()

# C. master_sppg.csv & master_sekolah.csv (HANYA koordinat asli, filter ketat fake Gudang Utara)
if os.path.exists('content/output_bersih/master_sppg.csv'):
    with open('content/output_bersih/master_sppg.csv', 'r', encoding='utf-8') as f:
        for row in csv.DictReader(f):
            sn = norm_name(row['Nama_SPPG'])
            if sn and (sn not in sppg_dict or not sppg_dict[sn].get('lat')):
                sppg_dict[sn] = {
                    'lat': sanitize_coord(row.get('Lat_SPPG'), True),
                    'lng': sanitize_coord(row.get('Long_SPPG'), False),
                    'kec': row.get('Kecamatan_SPPG'),
                    'kel': row.get('Kelurahan_SPPG')
                }

if os.path.exists('content/output_bersih/master_sekolah.csv'):
    with open('content/output_bersih/master_sekolah.csv', 'r', encoding='utf-8') as f:
        for row in csv.DictReader(f):
            schn = norm_name(row['Nama_Sekolah'])
            lat = sanitize_coord(row.get('Lat_Sekolah'), True)
            lng = sanitize_coord(row.get('Long_Sekolah'), False)
            # CRITICAL FIX: Jangan pernah gunakan koordinat jitter pusat kota Gudang Utara!
            if schn and lat and lng and not is_fake_gudang(lat, lng):
                item = {
                    'lat': lat,
                    'lng': lng,
                    'kec': row.get('Kecamatan_Sekolah'),
                    'kel': row.get('Kelurahan_Sekolah')
                }
                if schn not in school_dict:
                    school_dict[schn] = item
                sp = strip_prefix(schn)
                if sp and sp not in stripped_school_dict:
                    stripped_school_dict[sp] = item

print(f"   Lookup siap: {len(sppg_dict)} SPPG, {len(school_dict)} Sekolah unik terverifikasi.")

def extract_kelurahan(name, alamat, fallback_kel=''):
    if fallback_kel and str(fallback_kel).strip() not in ['', '-', 'None']:
        return str(fallback_kel).strip().title()
    t_name = ' ' + name.lower() + ' '
    t_addr = ' ' + alamat.lower() + ' ' if alamat else ''
    
    for k in sorted(all_kelurahans, key=lambda x: -len(x)):
        if f' {k} ' in t_name or f' {k}' in t_name:
            return k.title()
            
    m = re.search(r'kel(?:urahan)?\.?\s*([a-zA-Z\s]+?)(?:,|\.|\bkec|\bkot|$)', t_addr)
    if m:
        c = m.group(1).strip()
        if c.lower() in all_kelurahans:
            return c.title()
            
    for k in sorted(all_kelurahans, key=lambda x: -len(x)):
        if f' {k} ' in t_addr:
            return k.title()
    return ''

def get_sppg_geo(sppg_name):
    sn = norm_name(sppg_name)
    if sn in sppg_dict and sppg_dict[sn].get('lat'):
        return sppg_dict[sn]
    base = re.sub(r'\s+\d+$', '', sn)
    if base in sppg_dict and sppg_dict[base].get('lat'):
        return sppg_dict[base]
    for k in sppg_dict:
        if k.startswith(base) and sppg_dict[k].get('lat'):
            return sppg_dict[k]
    return {}

def get_school_geo(school_name):
    schn = norm_name(school_name)
    if schn in school_dict:
        return school_dict[schn]
    sp = strip_prefix(school_name)
    if sp and sp in stripped_school_dict:
        return stripped_school_dict[sp]
    return {}

# ─────────────────────────────────────────────────────────────────────────────
# 2. PARSE RAW DATABASE SPPG KOTA BANDUNG 3-11.XLSX
# ─────────────────────────────────────────────────────────────────────────────
print("2. Parsing berkas 'Database SPPG Kota Bandung 3-11.xlsx' sheet 'SPPG Ops Kota Bandung'...")
raw_file = 'Database SPPG Kota Bandung 3-11.xlsx'
wb_raw = openpyxl.load_workbook(raw_file, read_only=True, data_only=True)
ws_ops = wb_raw['SPPG Ops Kota Bandung']

raw_parsed_rows = []
current_sppg = None
current_section_date = ''

for idx, r in enumerate(ws_ops.iter_rows(values_only=True), start=1):
    if idx <= 3:
        continue
    
    col0 = clean_str(r[0])
    col1 = clean_str(r[1])
    col16 = clean_str(r[16])
    
    if 'operasional' in col0.lower() or 'beroperasional' in col0.lower():
        m = re.search(r'tanggal\s+([0-9]+)\s+([a-zA-Z]+)\s+([0-9]{4})', col0, re.IGNORECASE)
        if m:
            bln_map = {
                'januari': '01', 'februari': '02', 'maret': '03', 'april': '04',
                'mei': '05', 'juni': '06', 'juli': '07', 'agustus': '08',
                'september': '09', 'oktober': '10', 'november': '11', 'desember': '12'
            }
            d_str = f"{int(m.group(1)):02d}"
            m_str = bln_map.get(m.group(2).lower(), '01')
            y_str = m.group(3)
            current_section_date = f"{y_str}-{m_str}-{d_str}"
        continue
    
    if 'operasional' in col1.lower() or 'beroperasional' in col1.lower():
        continue
        
    if col1 and not col1.startswith('SPPG Beroperasional') and col1.lower() != 'nama sppg':
        sppg_name = col1
        yayasan = clean_str(r[5])
        ka_nama = clean_str(r[7])
        hp_raw = r[8]
        hp = format_phone(hp_raw)
        email = clean_str(r[9])
        kec = clean_str(r[13])
        alamat_sppg = clean_str(r[14])
        tot_siswa = sanitize_int(r[19])
        
        geo = get_sppg_geo(sppg_name)
        lat_sppg = geo.get('lat')
        lng_sppg = geo.get('lng')
        kel_sppg = extract_kelurahan(sppg_name, alamat_sppg, geo.get('kel'))
        if not kec and geo.get('kec'):
            kec = geo.get('kec')
            
        current_sppg = {
            'nama': sppg_name,
            'yayasan': yayasan,
            'ka_nama': ka_nama,
            'hp': hp,
            'email': email,
            'kec': kec,
            'kel': kel_sppg,
            'alamat': alamat_sppg,
            'lat': lat_sppg,
            'lng': lng_sppg,
            'total_siswa': tot_siswa,
        }
    
    if col16 and col16 not in ['-', '', 'None'] and not col16.lower().startswith('total') and col16.lower() != 'nama satuan pendidikan':
        if not current_sppg:
            continue
            
        sch_name = col16
        sch_addr = clean_str(r[17])
        jml_siswa = sanitize_int(r[18])
        tgl_pemberian = format_date(r[23], current_section_date)
        
        sch_geo = get_school_geo(sch_name)
        lat_sch = sch_geo.get('lat')
        lng_sch = sch_geo.get('lng')
        kec_sch = sch_geo.get('kec') or current_sppg['kec']
        kel_sch = sch_geo.get('kel') or extract_kelurahan(sch_name, sch_addr) or current_sppg['kel']
        
        if not sch_addr and sch_geo.get('alamat'):
            sch_addr = sch_geo.get('alamat')
            
        raw_parsed_rows.append({
            'raw_idx': idx,
            'sppg_nama': current_sppg['nama'],
            'sppg_yayasan': current_sppg['yayasan'],
            'sppg_alamat': current_sppg['alamat'],
            'sppg_lat': current_sppg['lat'],
            'sppg_lng': current_sppg['lng'],
            'sppg_email': current_sppg['email'],
            'sppg_hp': current_sppg['hp'],
            'sppg_kec': current_sppg['kec'],
            'sppg_kel': current_sppg['kel'],
            'sch_nama': sch_name,
            'sch_alamat': sch_addr,
            'sch_lat': lat_sch,
            'sch_lng': lng_sch,
            'sch_kec': kec_sch,
            'sch_kel': kel_sch,
            'sch_jml': jml_siswa,
            'sppg_total': current_sppg['total_siswa'],
            'tgl': tgl_pemberian,
            'status': 'Ya'
        })

wb_raw.close()
print(f"   Terparse {len(raw_parsed_rows)} baris relasi awal dari berkas mentah.")

# ─────────────────────────────────────────────────────────────────────────────
# 3. PROSES DEDUPLIKASI: AMBIL DATA TERBARU, HAPUS DATA LAMA
# ─────────────────────────────────────────────────────────────────────────────
print("3. Menjalankan proses deduplikasi (mengambil entri terbaru, menghapus entri lama)...")

def parse_tgl_obj(t_str):
    if not t_str or t_str in ['-', 'None', '']:
        return datetime(1900, 1, 1)
    try:
        return datetime.strptime(t_str[:10], '%Y-%m-%d')
    except:
        return datetime(1900, 1, 1)

groups = defaultdict(list)
for r in raw_parsed_rows:
    s_norm = norm_name(r['sch_nama'])
    is_formal = any(s_norm.startswith(p) for p in ['sdn', 'sd negeri', 'smpn', 'smp negeri', 'sman', 'sma negeri', 'smkn', 'smk negeri', 'mtsn', 'man'])
    
    if is_formal:
        group_key = ('formal', s_norm)
    else:
        group_key = ('non_formal', s_norm, r['sch_kec'].lower() if r['sch_kec'] else '')
    groups[group_key].append(r)

cleaned_distribusi = []
removed_distribusi = []

for group_key, rows in groups.items():
    if len(rows) == 1:
        cleaned_distribusi.append(rows[0])
    else:
        sppg_set = set(r['sppg_nama'] for r in rows)
        
        # Kasus khusus 1: SDN 061 Cijerah di SPPG yang sama kuotanya terpecah (288 siswa + 100 siswa)
        if len(sppg_set) == 1 and rows[0]['sppg_nama'] == 'SPPG Kota Bandung Bandung Kulon Cijerah 2' and 'sdn 061 cijerah' in group_key[1]:
            best = rows[-1]
            total_siswa = sum(int(r['sch_jml']) for r in rows if r['sch_jml'])
            best['sch_jml'] = total_siswa
            cleaned_distribusi.append(best)
            removed_distribusi.append((rows[0], f"Digabung kuota siswanya ({rows[0]['sch_jml']} + {rows[1]['sch_jml']} = {total_siswa})"))
            continue
            
        # Kasus khusus 2: MI Al Hikmah duplikat persis baris kembar di SPPG yang sama
        if len(sppg_set) == 1 and rows[0]['sch_nama'] == rows[1]['sch_nama'] and rows[0]['sch_jml'] == rows[1]['sch_jml']:
            best = rows[-1]
            cleaned_distribusi.append(best)
            removed_distribusi.append((rows[0], "Duplikat persis baris kembar di SPPG yang sama"))
            continue

        # Seleksi entri terbaru:
        # Prioritas: tanggal operasional valid > tanggal operasional terbaru > kuota siswa > urutan gelombang baris
        def sort_key(x):
            t_dt = parse_tgl_obj(x['tgl'])
            has_real_date = 1 if t_dt.year > 2000 else 0
            has_students = 1 if int(x['sch_jml'] or 0) > 0 else 0
            return (has_real_date, t_dt, has_students, x['raw_idx'])
            
        sorted_rows = sorted(rows, key=sort_key)
        best = sorted_rows[-1]
        cleaned_distribusi.append(best)
        
        for old in sorted_rows[:-1]:
            reason = f"Data lama dipindah ke '{best['sppg_nama']}' (Tgl: {best['tgl']}, Siswa: {best['sch_jml']})"
            removed_distribusi.append((old, reason))

cleaned_distribusi.sort(key=lambda x: x['raw_idx'])
print(f"   Hasil: {len(cleaned_distribusi)} baris valid dipertahankan, {len(removed_distribusi)} baris duplikat lama dihapus.")

# Validasi distribusi koordinat Gudang Utara
gudang_check = sum(1 for r in cleaned_distribusi if is_fake_gudang(r['sch_lat'], r['sch_lng']))
valid_coords = sum(1 for r in cleaned_distribusi if r['sch_lat'] is not None and r['sch_lng'] is not None)
print(f"   Status Spasial: {valid_coords} sekolah berkoordinat valid, {len(cleaned_distribusi) - valid_coords} tanpa koordinat (None), {gudang_check} di Gudang Utara.")

# ─────────────────────────────────────────────────────────────────────────────
# 4. MEMBUAT WORKBOOK OUTPUT 5-SHEET SESUAI STANDAR MBG
# ─────────────────────────────────────────────────────────────────────────────
output_file = 'MBG_Bandung_2026-11-04.xlsx'
print(f"4. Menyusun berkas Excel target '{output_file}'...")

wb_out = openpyxl.Workbook()
wb_out.remove(wb_out.active) # Hapus sheet default

# ── Sheet 1: Metadata ─────────────────────────────────────────────────────────
ws_meta = wb_out.create_sheet(title='Metadata')
ws_meta.sheet_state = 'hidden'
ws_meta.column_dimensions['A'].width = 24
ws_meta.column_dimensions['B'].width = 60

ws_meta.append(['Key', 'Value'])
ws_meta.append(['Version', '3.0'])
ws_meta.append(['Sheets', 'Distribusi,Buruan_Sae,Pasar,Koperasi'])
ws_meta.append(['Catatan', 'JANGAN ubah nama sheet atau kolom header. Isi data dimulai dari baris ke-2.'])
ws_meta.append(['Generated', datetime.now().isoformat()])

# ── Sheet 2: Distribusi ───────────────────────────────────────────────────────
ws_dist = wb_out.create_sheet(title='Distribusi')
ws_dist.views.sheetView[0].showGridLines = True
ws_dist.freeze_panes = 'A2'

dist_headers = [
    ('No', 8, FILL_SPPG),
    ('Nama SPPG', 25, FILL_SPPG),
    ('Nama Yayasan', 25, FILL_SPPG),
    ('Alamat_SPPG', 30, FILL_SPPG),
    ('Lat_SPPG', 14, FILL_SPPG),
    ('Long_SPPG', 14, FILL_SPPG),
    ('Email_KA_SPPG', 22, FILL_SPPG),
    ('No_HP_KA_SPPG', 18, FILL_SPPG),
    ('Kecamatan_SPPG', 20, FILL_SPPG),
    ('Kelurahan_SPPG', 20, FILL_SPPG),
    ('Nama_Sekolah', 28, FILL_SASAN),
    ('Alamat_Sekolah', 30, FILL_SASAN),
    ('Lat_Sekolah', 14, FILL_SASAN),
    ('Long_Sekolah', 14, FILL_SASAN),
    ('Kecamatan_Sekolah', 20, FILL_SASAN),
    ('Kelurahan_Sekolah', 20, FILL_SASAN),
    ('Jumlah_Siswa', 15, FILL_SASAN),
    ('Total_Siswa', 15, FILL_SASAN),
    ('Tanggal Pemberian', 18, FILL_SASAN),
    ('Status_Aktif', 14, FILL_SASAN),
]

ws_dist.row_dimensions[1].height = 26
for col_idx, (hdr_text, col_w, fill) in enumerate(dist_headers, start=1):
    col_letter = get_column_letter(col_idx)
    ws_dist.column_dimensions[col_letter].width = col_w
    cell = ws_dist.cell(row=1, column=col_idx, value=hdr_text)
    cell.fill = fill
    cell.font = FONT_HEADER
    cell.border = BORDER_THIN
    cell.alignment = ALIGN_CENTER

for idx, r in enumerate(cleaned_distribusi, start=1):
    row_num = idx + 1
    ws_dist.row_dimensions[row_num].height = 20
    
    vals = [
        idx,
        sanitize_formula(r['sppg_nama']),
        sanitize_formula(r['sppg_yayasan']),
        sanitize_formula(r['sppg_alamat']),
        r['sppg_lat'],
        r['sppg_lng'],
        sanitize_formula(r['sppg_email']),
        sanitize_formula(r['sppg_hp']),
        sanitize_formula(r['sppg_kec']),
        sanitize_formula(r['sppg_kel']),
        sanitize_formula(r['sch_nama']),
        sanitize_formula(r['sch_alamat']),
        r['sch_lat'],
        r['sch_lng'],
        sanitize_formula(r['sch_kec']),
        sanitize_formula(r['sch_kel']),
        r['sch_jml'],
        r['sppg_total'],
        sanitize_formula(r['tgl']),
        sanitize_formula(r['status']),
    ]
    
    for c_idx, val in enumerate(vals, start=1):
        cell = ws_dist.cell(row=row_num, column=c_idx, value=val)
        cell.font = FONT_DATA
        cell.border = BORDER_THIN
        
        if c_idx == 1:
            cell.alignment = ALIGN_CENTER
        elif c_idx in [5, 6, 13, 14]:
            cell.alignment = ALIGN_RIGHT
            if val is not None:
                cell.number_format = '0.000000'
        elif c_idx in [17, 18]:
            cell.alignment = ALIGN_RIGHT
            if val is not None:
                cell.number_format = '#,##0'
        elif c_idx in [19, 20]:
            cell.alignment = ALIGN_CENTER
        else:
            cell.alignment = ALIGN_LEFT

# ── Sheet 3, 4, 5: Buruan_Sae, Pasar, Koperasi dari master template ───────────
print("5. Menyalin data pendukung referensi (Buruan_Sae, Pasar, Koperasi)...")
template_ref = 'MBG_Bandung_2026-11-04(1).xlsx'
if not os.path.exists(template_ref):
    template_ref = 'MBG_Bandung_2026-11-04.xlsx'

src_wb = openpyxl.load_workbook(template_ref, data_only=True)

for sheet_name in ['Buruan_Sae', 'Pasar', 'Koperasi']:
    if sheet_name in src_wb.sheetnames:
        src_ws = src_wb[sheet_name]
        tgt_ws = wb_out.create_sheet(title=sheet_name)
        tgt_ws.views.sheetView[0].showGridLines = True
        tgt_ws.freeze_panes = 'A2'
        
        for col_l, cd in src_ws.column_dimensions.items():
            tgt_ws.column_dimensions[col_l].width = cd.width
            
        for r_idx, row in enumerate(src_ws.iter_rows(values_only=False), start=1):
            tgt_ws.row_dimensions[r_idx].height = src_ws.row_dimensions[r_idx].height
            for c_idx, src_cell in enumerate(row, start=1):
                tgt_cell = tgt_ws.cell(row=r_idx, column=c_idx, value=src_cell.value)
                if r_idx == 1:
                    tgt_cell.fill = FILL_GEN if sheet_name != 'Buruan_Sae' or c_idx <= 7 else FILL_SASAN
                    tgt_cell.font = FONT_HEADER
                    tgt_cell.alignment = ALIGN_CENTER
                else:
                    tgt_cell.font = FONT_DATA
                    if isinstance(src_cell.value, (int, float)):
                        tgt_cell.alignment = ALIGN_RIGHT
                        if src_cell.number_format:
                            tgt_cell.number_format = src_cell.number_format
                    else:
                        tgt_cell.alignment = ALIGN_LEFT
                tgt_cell.border = BORDER_THIN
        
        # Merge sel kolom 1-7 untuk Buruan_Sae yang memiliki banyak komoditas
        if sheet_name == 'Buruan_Sae':
            curr_start = 2
            curr_nama = str(tgt_ws.cell(row=2, column=2).value or '').strip().lower()
            for r in range(3, tgt_ws.max_row + 2):
                r_nama = str(tgt_ws.cell(row=r, column=2).value or '').strip().lower() if r <= tgt_ws.max_row else None
                if r > tgt_ws.max_row or r_nama != curr_nama:
                    if r - 1 > curr_start:
                        for col_idx in range(1, 8):
                            tgt_ws.merge_cells(start_row=curr_start, start_column=col_idx, end_row=r - 1, end_column=col_idx)
                            tgt_ws.cell(row=curr_start, column=col_idx).alignment = Alignment(vertical='center', horizontal='center' if col_idx == 1 else 'left')
                    curr_start = r
                    curr_nama = r_nama

src_wb.close()

wb_out.save(output_file)
wb_out.close()
print(f"SUKSES! Berkas '{output_file}' berhasil diperbarui dengan data koordinat bersih.")
