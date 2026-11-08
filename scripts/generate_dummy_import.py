import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import datetime

# Buat workbook baru
wb = openpyxl.Workbook()
# Hapus sheet default
wb.remove(wb.active)

# Palet warna & font standar v3.0
FONT_HEADER = Font(name='Segoe UI', size=10, bold=True, color='FFFFFF')
FONT_DATA   = Font(name='Segoe UI', size=9, bold=False, color='1E293B')
FONT_BOLD   = Font(name='Segoe UI', size=9, bold=True, color='1E293B')

FILL_SPPG    = PatternFill(start_color='1E3A8A', end_color='1E3A8A', fill_type='solid') # Biru tua
FILL_SASARAN = PatternFill(start_color='065F46', end_color='065F46', fill_type='solid') # Hijau tua
FILL_GENERIC = PatternFill(start_color='1E293B', end_color='1E293B', fill_type='solid') # Slate tua

BORDER_THIN = Border(
    left=Side(style='thin', color='CBD5E1'),
    right=Side(style='thin', color='CBD5E1'),
    top=Side(style='thin', color='CBD5E1'),
    bottom=Side(style='thin', color='CBD5E1')
)

ALIGN_CENTER = Alignment(horizontal='center', vertical='center', wrap_text=False)
ALIGN_LEFT   = Alignment(horizontal='left', vertical='center', wrap_text=False)
ALIGN_RIGHT  = Alignment(horizontal='right', vertical='center', wrap_text=False)

# ─────────────────────────────────────────────────────────────────────────────
# 1. SHEET METADATA
# ─────────────────────────────────────────────────────────────────────────────
ws_meta = wb.create_sheet(title='Metadata')
ws_meta.views.sheetView[0].showGridLines = True
ws_meta.column_dimensions['A'].width = 18
ws_meta.column_dimensions['B'].width = 65

meta_data = [
    ('Key', 'Value'),
    ('Version', '3.0'),
    ('Sheets', 'Distribusi,Buruan_Sae,Pasar,Koperasi'),
    ('Catatan', 'Dataset Dummy Pengujian UAT Import MBG Kota Bandung. Format resmi v3.0.'),
    ('Generated', datetime.datetime.now().isoformat())
]

for r_idx, (k, v) in enumerate(meta_data, start=1):
    c1 = ws_meta.cell(row=r_idx, column=1, value=k)
    c2 = ws_meta.cell(row=r_idx, column=2, value=v)
    if r_idx == 1:
        c1.fill = FILL_GENERIC
        c2.fill = FILL_GENERIC
        c1.font = FONT_HEADER
        c2.font = FONT_HEADER
        c1.alignment = ALIGN_CENTER
        c2.alignment = ALIGN_LEFT
    else:
        c1.font = FONT_BOLD
        c2.font = FONT_DATA
        c1.alignment = ALIGN_LEFT
        c2.alignment = ALIGN_LEFT
    c1.border = BORDER_THIN
    c2.border = BORDER_THIN

# ─────────────────────────────────────────────────────────────────────────────
# 2. SHEET DISTRIBUSI
# ─────────────────────────────────────────────────────────────────────────────
ws_dist = wb.create_sheet(title='Distribusi')
ws_dist.views.sheetView[0].showGridLines = True
ws_dist.freeze_panes = 'A2'

dist_headers = [
    'No', 'Nama SPPG', 'Nama Yayasan', 'Alamat_SPPG', 'Lat_SPPG', 'Long_SPPG',
    'Email_KA_SPPG', 'No_HP_KA_SPPG', 'Kecamatan_SPPG', 'Kelurahan_SPPG',
    'Nama_Sekolah', 'Alamat_Sekolah', 'Lat_Sekolah', 'Long_Sekolah',
    'Kecamatan_Sekolah', 'Kelurahan_Sekolah', 'Jumlah_Siswa', 'Total_Siswa',
    'Tanggal Pemberian', 'Status_Aktif'
]

for col_idx, h in enumerate(dist_headers, start=1):
    cell = ws_dist.cell(row=1, column=col_idx, value=h)
    cell.fill = FILL_SPPG if col_idx <= 10 else FILL_SASARAN
    cell.font = FONT_HEADER
    cell.alignment = ALIGN_CENTER
    cell.border = BORDER_THIN

dist_data = [
    # SPPG 1: Coblong Dago (3 Sekolah)
    {
        'sppg_no': 1, 'sppg_nama': 'SPPG Kota Bandung Coblong Dago 1', 'yayasan': 'Yayasan Sejahtera Dago',
        'sppg_alamat': 'Jl. Ir. H. Juanda No. 120, Dago', 'sppg_lat': -6.885400, 'sppg_lng': 107.614500,
        'email': 'sppg.dago1@mbg.bandung.go.id', 'hp': '081234567801', 'sppg_kec': 'Coblong', 'sppg_kel': 'Dago',
        'schools': [
            {'nama': 'SD Negeri Dago 01', 'alamat': 'Jl. Dago Barat No. 15', 'lat': -6.886200, 'lng': 107.615200, 'kec': 'Coblong', 'kel': 'Dago', 'porsi': 250, 'tgl': '2026-06-01', 'status': 'Aktif'},
            {'nama': 'SMP Negeri 35 Bandung', 'alamat': 'Jl. Dago Elos No. 8', 'lat': -6.884100, 'lng': 107.616300, 'kec': 'Coblong', 'kel': 'Dago', 'porsi': 350, 'tgl': '2026-06-01', 'status': 'Aktif'},
            {'nama': 'TK Kartika Dago', 'alamat': 'Jl. Dago Asri No. 4', 'lat': -6.887000, 'lng': 107.613800, 'kec': 'Coblong', 'kel': 'Dago', 'porsi': 80, 'tgl': '2026-06-01', 'status': 'Aktif'},
        ]
    },
    # SPPG 2: Sukajadi Pasteur (2 Sekolah)
    {
        'sppg_no': 2, 'sppg_nama': 'SPPG Kota Bandung Sukajadi Pasteur 1', 'yayasan': 'Yayasan Harapan Bangsa Pasteur',
        'sppg_alamat': 'Jl. Dr. Djunjunan No. 88, Pasteur', 'sppg_lat': -6.896200, 'sppg_lng': 107.587300,
        'email': 'sppg.pasteur1@mbg.bandung.go.id', 'hp': '081234567802', 'sppg_kec': 'Sukajadi', 'sppg_kel': 'Pasteur',
        'schools': [
            {'nama': 'SD Negeri Sukagalih 03', 'alamat': 'Jl. Sukagalih No. 45', 'lat': -6.895000, 'lng': 107.589100, 'kec': 'Sukajadi', 'kel': 'Pasteur', 'porsi': 220, 'tgl': '2026-06-02', 'status': 'Aktif'},
            {'nama': 'SMP Negeri 26 Bandung', 'alamat': 'Jl. Sukamulya No. 12', 'lat': -6.898100, 'lng': 107.585400, 'kec': 'Sukajadi', 'kel': 'Pasteur', 'porsi': 410, 'tgl': '2026-06-02', 'status': 'Aktif'},
        ]
    },
    # SPPG 3: Sumur Bandung Braga (2 Sekolah)
    {
        'sppg_no': 3, 'sppg_nama': 'SPPG Kota Bandung Sumur Bandung Braga 1', 'yayasan': 'Yayasan Bina Prestasi Braga',
        'sppg_alamat': 'Jl. Braga No. 50, Braga', 'sppg_lat': -6.917800, 'sppg_lng': 107.609500,
        'email': 'sppg.braga1@mbg.bandung.go.id', 'hp': '081234567803', 'sppg_kec': 'Sumur Bandung', 'sppg_kel': 'Braga',
        'schools': [
            {'nama': 'SD Negeri Kebon Pisang 01', 'alamat': 'Jl. Naripan No. 22', 'lat': -6.918900, 'lng': 107.611200, 'kec': 'Sumur Bandung', 'kel': 'Braga', 'porsi': 180, 'tgl': '2026-06-03', 'status': 'Aktif'},
            {'nama': 'SMP Negeri 2 Bandung', 'alamat': 'Jl. Sumatra No. 40', 'lat': -6.914500, 'lng': 107.612800, 'kec': 'Sumur Bandung', 'kel': 'Braga', 'porsi': 520, 'tgl': '2026-06-03', 'status': 'Aktif'},
        ]
    }
]

curr_row = 2
for grp in dist_data:
    start_r = curr_row
    tot_siswa = sum(s['porsi'] for s in grp['schools'])
    for sch in grp['schools']:
        row_vals = [
            grp['sppg_no'], grp['sppg_nama'], grp['yayasan'], grp['sppg_alamat'],
            grp['sppg_lat'], grp['sppg_lng'], grp['email'], grp['hp'],
            grp['sppg_kec'], grp['sppg_kel'],
            sch['nama'], sch['alamat'], sch['lat'], sch['lng'],
            sch['kec'], sch['kel'], sch['porsi'], tot_siswa,
            sch['tgl'], sch['status']
        ]
        for c_idx, val in enumerate(row_vals, start=1):
            cell = ws_dist.cell(row=curr_row, column=c_idx, value=val)
            cell.font = FONT_DATA
            cell.border = BORDER_THIN
            if c_idx == 1:
                cell.alignment = ALIGN_CENTER
            elif c_idx in [5, 6, 13, 14]:
                cell.alignment = ALIGN_RIGHT
                cell.number_format = '0.000000'
            elif c_idx in [17, 18]:
                cell.alignment = ALIGN_RIGHT
                cell.number_format = '#,##0'
            elif c_idx in [19, 20]:
                cell.alignment = ALIGN_CENTER
            else:
                cell.alignment = ALIGN_LEFT
        curr_row += 1
    
    end_r = curr_row - 1
    if end_r > start_r:
        # Merge kolom SPPG 1 s.d. 10
        for col_idx in range(1, 11):
            ws_dist.merge_cells(start_row=start_r, start_column=col_idx, end_row=end_r, end_column=col_idx)
            ws_dist.cell(row=start_r, column=col_idx).alignment = Alignment(vertical='center', horizontal='center' if col_idx == 1 else 'left')
        # Merge kolom Total_Siswa (kolom 18)
        ws_dist.merge_cells(start_row=start_r, start_column=18, end_row=end_r, end_column=18)
        ws_dist.cell(row=start_r, column=18).alignment = Alignment(vertical='center', horizontal='right')

# ─────────────────────────────────────────────────────────────────────────────
# 3. SHEET BURUAN_SAE
# ─────────────────────────────────────────────────────────────────────────────
ws_buruan = wb.create_sheet(title='Buruan_Sae')
ws_buruan.views.sheetView[0].showGridLines = True
ws_buruan.freeze_panes = 'A2'

buruan_headers = [
    'No', 'Nama_Kelompok', 'Alamat', 'Kelurahan', 'Kecamatan',
    'Lattitude', 'Longitude', 'Jenis', 'Komoditi', 'Total_yang_dihasilkan'
]

for col_idx, h in enumerate(buruan_headers, start=1):
    cell = ws_buruan.cell(row=1, column=col_idx, value=h)
    cell.fill = FILL_SPPG if col_idx <= 7 else FILL_SASARAN
    cell.font = FONT_HEADER
    cell.alignment = ALIGN_CENTER
    cell.border = BORDER_THIN

buruan_data = [
    {
        'no': 1, 'nama': 'Buruan SAE Berkah Dago', 'alamat': 'RW 04 Dago',
        'kelurahan': 'Dago', 'kecamatan': 'Coblong', 'lat': -6.885800, 'lng': 107.614800,
        'komoditi': [
            {'jenis': 'Pertanian', 'komoditi': 'Kangkung', 'total': 25},
            {'jenis': 'Pertanian', 'komoditi': 'Bayam Hijau', 'total': 20},
            {'jenis': 'Perikanan', 'komoditi': 'Ikan Nila', 'total': 50},
        ]
    },
    {
        'no': 2, 'nama': 'Buruan SAE Hijau Sukajadi', 'alamat': 'RW 02 Pasteur',
        'kelurahan': 'Pasteur', 'kecamatan': 'Sukajadi', 'lat': -6.896700, 'lng': 107.587900,
        'komoditi': [
            {'jenis': 'Pertanian', 'komoditi': 'Cabai Rawit', 'total': 15},
            {'jenis': 'Pertanian', 'komoditi': 'Tomat', 'total': 30},
        ]
    },
    {
        'no': 3, 'nama': 'Buruan SAE Asri Braga', 'alamat': 'RW 01 Braga',
        'kelurahan': 'Braga', 'kecamatan': 'Sumur Bandung', 'lat': -6.918200, 'lng': 107.609900,
        'komoditi': [
            {'jenis': 'Pertanian', 'komoditi': 'Pakcoy', 'total': 18},
            {'jenis': 'Pertanian', 'komoditi': 'Selada', 'total': 12},
        ]
    }
]

curr_row = 2
for grp in buruan_data:
    start_r = curr_row
    for k in grp['komoditi']:
        row_vals = [
            grp['no'], grp['nama'], grp['alamat'], grp['kelurahan'], grp['kecamatan'],
            grp['lat'], grp['lng'], k['jenis'], k['komoditi'], k['total']
        ]
        for c_idx, val in enumerate(row_vals, start=1):
            cell = ws_buruan.cell(row=curr_row, column=c_idx, value=val)
            cell.font = FONT_DATA
            cell.border = BORDER_THIN
            if c_idx == 1:
                cell.alignment = ALIGN_CENTER
            elif c_idx in [6, 7]:
                cell.alignment = ALIGN_RIGHT
                cell.number_format = '0.000000'
            elif c_idx == 10:
                cell.alignment = ALIGN_RIGHT
                cell.number_format = '#,##0'
            else:
                cell.alignment = ALIGN_LEFT
        curr_row += 1
    
    end_r = curr_row - 1
    if end_r > start_r:
        # Merge kolom 1 s.d. 7 untuk Buruan SAE
        for col_idx in range(1, 8):
            ws_buruan.merge_cells(start_row=start_r, start_column=col_idx, end_row=end_r, end_column=col_idx)
            ws_buruan.cell(row=start_r, column=col_idx).alignment = Alignment(vertical='center', horizontal='center' if col_idx == 1 else 'left')

# ─────────────────────────────────────────────────────────────────────────────
# 4. SHEET PASAR
# ─────────────────────────────────────────────────────────────────────────────
ws_pasar = wb.create_sheet(title='Pasar')
ws_pasar.views.sheetView[0].showGridLines = True
ws_pasar.freeze_panes = 'A2'

pasar_headers = ['No', 'Nama', 'Alamat', 'Kecamatan', 'Kelurahan', 'Latitude', 'Longitude']
for col_idx, h in enumerate(pasar_headers, start=1):
    cell = ws_pasar.cell(row=1, column=col_idx, value=h)
    cell.fill = FILL_GENERIC
    cell.font = FONT_HEADER
    cell.alignment = ALIGN_CENTER
    cell.border = BORDER_THIN

pasar_rows = [
    [1, 'Pasar Simpang Dago', 'Jl. Dipatiukur No. 1', 'Coblong', 'Lebak Siliwangi', -6.884500, 107.613900],
    [2, 'Pasar Sederhana', 'Jl. Jurang No. 1', 'Sukajadi', 'Pasteur', -6.892300, 107.598200],
    [3, 'Pasar Baru Trade Center', 'Jl. Otto Iskandardinata No. 70', 'Andir', 'Kebon Jeruk', -6.917600, 107.602500],
]

for r_idx, row in enumerate(pasar_rows, start=2):
    for c_idx, val in enumerate(row, start=1):
        cell = ws_pasar.cell(row=r_idx, column=c_idx, value=val)
        cell.font = FONT_DATA
        cell.border = BORDER_THIN
        if c_idx == 1:
            cell.alignment = ALIGN_CENTER
        elif c_idx in [6, 7]:
            cell.alignment = ALIGN_RIGHT
            cell.number_format = '0.000000'
        else:
            cell.alignment = ALIGN_LEFT

# ─────────────────────────────────────────────────────────────────────────────
# 5. SHEET KOPERASI
# ─────────────────────────────────────────────────────────────────────────────
ws_kop = wb.create_sheet(title='Koperasi')
ws_kop.views.sheetView[0].showGridLines = True
ws_kop.freeze_panes = 'A2'

kop_headers = ['No', 'Nama', 'Alamat', 'Kecamatan', 'Kelurahan', 'Latitude', 'Longitude']
for col_idx, h in enumerate(kop_headers, start=1):
    cell = ws_kop.cell(row=1, column=col_idx, value=h)
    cell.fill = FILL_GENERIC
    cell.font = FONT_HEADER
    cell.alignment = ALIGN_CENTER
    cell.border = BORDER_THIN

kop_rows = [
    [1, 'Koperasi Merah Putih Coblong Mandiri', 'Jl. Cisitu Lama No. 10', 'Coblong', 'Dago', -6.883100, 107.611500],
    [2, 'Koperasi Merah Putih Sukajadi Sejahtera', 'Jl. Sukajadi No. 142', 'Sukajadi', 'Pasteur', -6.894100, 107.592100],
    [3, 'Koperasi Merah Putih Braga Bersama', 'Jl. Suniaraja No. 35', 'Sumur Bandung', 'Braga', -6.916200, 107.607400],
]

for r_idx, row in enumerate(kop_rows, start=2):
    for c_idx, val in enumerate(row, start=1):
        cell = ws_kop.cell(row=r_idx, column=c_idx, value=val)
        cell.font = FONT_DATA
        cell.border = BORDER_THIN
        if c_idx == 1:
            cell.alignment = ALIGN_CENTER
        elif c_idx in [6, 7]:
            cell.alignment = ALIGN_RIGHT
            cell.number_format = '0.000000'
        else:
            cell.alignment = ALIGN_LEFT

# ─────────────────────────────────────────────────────────────────────────────
# Auto-fit Column Widths untuk semua sheet
# ─────────────────────────────────────────────────────────────────────────────
for ws in [ws_dist, ws_buruan, ws_pasar, ws_kop]:
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = 0
        for cell in col:
            v_str = str(cell.value or '')
            if len(v_str) > max_len:
                max_len = len(v_str)
        ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

out_file = 'MBG_Bandung_Dummy_Import.xlsx'
wb.save(out_file)
wb.close()
print(f"SUKSES: File dummy import berhasil dibuat: '{out_file}'")
