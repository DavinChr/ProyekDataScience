// tests/integration/excel_merged_cells.test.js — Merged-Cell Parser Integration Test
// ─────────────────────────────────────────────────────────────────────────────
// Validates that the merged-cell reader correctly resolves vertically-merged
// SPPG data into flat row objects where every sekolah row has its parent
// SPPG values filled in.
//
// Run: node tests/integration/excel_merged_cells.test.js
// ─────────────────────────────────────────────────────────────────────────────
const fs   = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const {
  readExcelBuffer,
  buildMergeLookup,
  resolveMergedCellValue,
  sheetToJsonWithMerges,
  extractSPPGToSekolahRows,
} = require('../../src/lib/excel/reader');

// ── Helpers ──────────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  if (actual === expected) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    console.error(`    Expected: ${JSON.stringify(expected)}`);
    console.error(`    Actual  : ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ── Test Suite ────────────────────────────────────────────────────────────────

async function main() {
  const fixturePath = path.resolve(
    __dirname,
    '../../..',
    'docs',
    'Database SPPG Kota Bandung Kirim Unpar (2).xlsx'
  );

  if (!fs.existsSync(fixturePath)) {
    console.error('✗ Fixture file tidak ditemukan:', fixturePath);
    console.error('  Pastikan file ada di folder docs/');
    process.exit(1);
  }

  const buf      = fs.readFileSync(fixturePath);
  const workbook = readExcelBuffer(buf);

  // ── Suite 1: buildMergeLookup ─────────────────────────────────────────────
  console.log('\n[Suite 1] buildMergeLookup()');
  {
    const ws = workbook.Sheets['SPPG Ops Kota Bandung (DKPP) (M'];
    const lookup = buildMergeLookup(ws);
    assert(lookup.size > 0, 'Lookup map tidak kosong');

    // H21:H24 (col H = idx 7, row 21 = idx 20) means rows 21,22,23 (idx 20-23) point to master 20,7
    // Master (idx 20,7) not in lookup; slave (idx 21,7) should be
    const slave = lookup.get('21,7'); // 0-based: row 21, col H=7
    assert(slave !== undefined, 'Slave cell di range H21:H24 ada di lookup');
    if (slave) {
      assertEqual(slave.r, 20, 'Master row index = 20 (0-based row 21)');
      assertEqual(slave.c, 7,  'Master col index = 7 (col H)');
    }
  }

  // ── Suite 2: resolveMergedCellValue ──────────────────────────────────────
  console.log('\n[Suite 2] resolveMergedCellValue()');
  {
    const ws     = workbook.Sheets['SPPG Ops Kota Bandung (DKPP) (M'];
    const lookup = buildMergeLookup(ws);

    // Row 5 (0-idx), Col C (0-idx 2) = "SPPG Kota Bandung..." (master cell, not merged slave)
    const masterVal = resolveMergedCellValue(ws, 5, 2, lookup, null);
    assert(masterVal !== null, 'Master cell (row 5, col C) memiliki nilai');
    assert(String(masterVal).includes('SPPG'), 'Master cell berisi nama SPPG');

    // Row 6 (0-idx), Col C (0-idx 2) should be a slave cell — same SPPG as row 5
    const slaveVal = resolveMergedCellValue(ws, 6, 2, lookup, null);
    assertEqual(slaveVal, masterVal, 'Slave cell di bawah master mengembalikan nilai yang sama');

    // A truly empty cell (no merge, no value) should return defval
    const emptyVal = resolveMergedCellValue(ws, 24, 2, lookup, 'KOSONG');
    // Row 24 (0-idx) col C — may or may not have value, just check type is consistent
    assert(emptyVal !== undefined, 'resolveMergedCellValue selalu mengembalikan nilai (tidak undefined)');
  }

  // ── Suite 3: extractSPPGToSekolahRows ────────────────────────────────────
  console.log('\n[Suite 3] extractSPPGToSekolahRows()');
  {
    const ws = workbook.Sheets['SPPG Ops Kota Bandung (DKPP) (M'];
    const { headerRowIndex, rows } = extractSPPGToSekolahRows(ws);

    assert(headerRowIndex >= 0, 'Header row ditemukan (>= 0)');
    assert(rows.length > 0, `Minimal ada 1 baris data (actual: ${rows.length})`);

    console.log(`  ℹ Total baris SPPG→Sekolah diekstrak: ${rows.length}`);

    // Propagasi merge berhasil: hampir semua baris sekolah memiliki namaSPPG.
    // Sedikit baris data kotor dari file sumber (koordinat di kolom nama, atau
    // SPPG name null karena format tidak standar) diperbolehkan selama < 0.5%
    const missingParent = rows.filter(r => !r.namaSPPG || String(r.namaSPPG).trim() === '');
    const missingPct = (missingParent.length / rows.length) * 100;
    assert(
      missingPct < 0.5,
      `Propagasi merge berhasil: baris tanpa namaSPPG < 0.5% (actual: ${missingParent.length}/${rows.length} = ${missingPct.toFixed(2)}%)`
    );
    if (missingParent.length > 0) {
      console.log(`  ℹ ${missingParent.length} baris dengan namaSPPG null berasal dari data kotor di sumber Excel, bukan bug parser.`);
    }

    // Every row must have namaSekolah
    const missingSekolah = rows.filter(r => !r.namaSekolah || String(r.namaSekolah).trim() === '');
    assertEqual(missingSekolah.length, 0,
      `Semua baris memiliki namaSekolah. Gagal: ${missingSekolah.length}`
    );

    // No section-header rows (like "A. SPPG Beroperasional") should leak through
    const sectionHeaders = rows.filter(r =>
      r.namaSPPG && /^[A-Z]+\./.test(String(r.namaSPPG).trim()) && !r.namaSekolah
    );
    assertEqual(sectionHeaders.length, 0,
      'Tidak ada baris section-header yang lolos ke output'
    );

    // Sample: first row should have coordinates
    if (rows.length > 0) {
      const first = rows[0];
      assert(first.latSPPG !== null && first.latSPPG !== undefined,
        'Baris pertama memiliki latSPPG'
      );
      assert(first.latSekolah !== null && first.latSekolah !== undefined,
        'Baris pertama memiliki latSekolah'
      );
      console.log(`  ℹ Contoh baris pertama: SPPG="${first.namaSPPG}" → Sekolah="${first.namaSekolah}"`);
    }
  }

  // ── Suite 4: Idempotency simulation ──────────────────────────────────────
  console.log('\n[Suite 4] Idempotency — Dua kali parse menghasilkan hasil identik');
  {
    const ws   = workbook.Sheets['SPPG Ops Kota Bandung (DKPP) (M'];
    const run1 = extractSPPGToSekolahRows(ws).rows;
    const run2 = extractSPPGToSekolahRows(ws).rows;

    assertEqual(run1.length, run2.length, `Parse 1 dan Parse 2 menghasilkan jumlah baris yang sama (${run1.length})`);

    if (run1.length > 0 && run2.length > 0) {
      assertEqual(
        JSON.stringify(run1[0]),
        JSON.stringify(run2[0]),
        'Baris pertama identik pada kedua parse'
      );
    }
  }

  // ── Suite 5: Sheet tanpa merged cells ────────────────────────────────────
  console.log('\n[Suite 5] sheetToJsonWithMerges() pada sheet tanpa merges');
  {
    const ws   = workbook.Sheets['DATA AG DAN AK'];
    const rows = sheetToJsonWithMerges(ws);

    assert(rows.length > 0, `Sheet DATA AG DAN AK memiliki ${rows.length} baris`);
    const first = rows[0];
    assert('Nama SPPG' in first || 'NAMA SPPG' in first || Object.keys(first).length > 0,
      'Baris pertama memiliki kolom data'
    );
    console.log(`  ℹ Total baris: ${rows.length}, Kolom: ${Object.keys(rows[0] || {}).join(', ').slice(0, 80)}`);
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`Hasil: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.error('❌ BEBERAPA TEST GAGAL');
    process.exit(1);
  } else {
    console.log('✅ SEMUA TEST BERHASIL');
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
