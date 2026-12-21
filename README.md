# Kasir Closing

Aplikasi Android buat kasir dan rekap closing penjualan harian (Expo / React Native).
Semua data disimpan **offline** di database SQLite di HP, tidak butuh internet.

## Fitur
- **Kasir**: catat penjualan per menu, bayar Tunai (dengan hitung kembalian) atau QRIS
- **Closing**: omzet harian, rincian item, pengeluaran, modal awal, kas seharusnya vs uang di laci (selisih), bagikan rekap ke WhatsApp
- **Laporan**: omzet, pengeluaran, dan item terlaris per bulan
- **Menu**: tambah, ubah nama/harga, hapus
- **Setelan**: nama usaha, export/import backup (JSON), export transaksi (CSV untuk Excel), hapus data

## Backup
Export backup membuat file JSON lewat menu share HP (simpan ke Drive, kirim ke WhatsApp, dll).
Import bisa **Gabung** (data di HP dipertahankan, tidak ada duplikat) atau **Timpa semua**.

## Build APK
Setiap push ke `main` otomatis menjalankan test lalu build APK lewat GitHub Actions.
Buka tab **Actions**, pilih run terbaru, download artifact `kasir-closing-apk`.
Bisa juga dijalankan manual lewat **Run workflow**.

APK ditandatangani pakai debug keystore, cocok untuk dipakai sendiri, bukan untuk upload ke Play Store.

## Jalanin lokal
```
npm install
npm test
npx expo start
```
