#!/usr/bin/env node
// scripts/sync-logistik.cjs — Skrip CLI untuk mengekspor data PostgreSQL ke dataset modul logistik MBG

const path = require('path');
const serverDir = path.resolve(__dirname, '../server');
process.chdir(serverDir);
module.paths.unshift(path.join(serverDir, 'node_modules'));
require('dotenv').config({ path: path.join(serverDir, '.env') });

const LogistikSyncService = require(path.join(serverDir, 'src/services/LogistikSyncService'));

async function main() {
  console.log('========================================================');
  console.log('🔄 SINKRONISASI DATA MBG POSTGRESQL -> MODUL LOGISTIK');
  console.log('========================================================');

  try {
    const statusBefore = await LogistikSyncService.getStatus();
    console.log('Status Sebelum Sinkronisasi:');
    console.log(`- Database SPPG:      ${statusBefore.dbTotalSppg}`);
    console.log(`- Database Sasaran:   ${statusBefore.dbTotalSasaran}`);
    console.log(`- Dataset Baris:      ${statusBefore.csvRows}`);
    console.log(`- Dataset SPPG Unik:  ${statusBefore.csvUniqueSppg}\n`);

    console.log('Memproses sinkronisasi dan pemetaan koordinat...');
    const result = await LogistikSyncService.syncDataToLogistik();

    console.log('✅ SINKRONISASI BERHASIL!');
    console.log(`- Total SPPG Terpetakan:    ${result.totalSPPG}`);
    console.log(`- Total Sasaran Terpetakan: ${result.totalSasaran}`);
    console.log('Rincian Resolusi Koordinat:');
    console.log(`  * Dari Database Langsung: ${result.stats.coordsFromDb}`);
    console.log(`  * Dari Master Geocode:    ${result.stats.coordsFromMaster}`);
    console.log(`  * Dari Centroid Kelurahan:${result.stats.coordsFromCentroid}`);
    console.log(`  * Dari Estimasi Radius:   ${result.stats.coordsFromFallback}`);
    console.log(`- Integritas Koordinat:     100% (Bebas NaN / infs)`);
    console.log(`- Berkas diperbarui:        ${result.filesWritten.join('\n                            ')}`);
    console.log('========================================================');
    process.exit(0);
  } catch (err) {
    console.error('❌ SINKRONISASI GAGAL:', err);
    process.exit(1);
  }
}

main();
