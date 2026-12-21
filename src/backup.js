// Export/import file backup. Memakai modul Expo (file system, share sheet), jadi hanya jalan di aplikasi.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { exportAll, exportCsv, setSetting } from './db.js';
import { stamp } from './format.js';

async function shareText(filename, text, mimeType, dialogTitle) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Fitur berbagi file tidak tersedia di HP ini.');
  }
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

// Backup lengkap (JSON). Bisa di-import lagi ke aplikasi ini.
export async function exportBackup(db) {
  const dump = await exportAll(db);
  await shareText('kasir-backup-' + stamp() + '.json', JSON.stringify(dump), 'application/json', 'Simpan backup data kasir');
  await setSetting(db, 'last_backup', new Date().toISOString());
  return dump.counts;
}

// Semua transaksi per item, buat dibuka di Excel / Google Sheets.
export async function exportTransactionsCsv(db) {
  const csv = await exportCsv(db);
  await shareText('kasir-transaksi-' + stamp() + '.csv', csv, 'text/csv', 'Simpan data transaksi');
}

// Pilih file backup. Mengembalikan { name, text } atau null kalau dibatalkan.
export async function pickBackupFile() {
  const r = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (r.canceled || !r.result) return null;
  const f = Array.isArray(r.result) ? r.result[0] : r.result;
  return { name: f.name, text: await f.text() };
}
