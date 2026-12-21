# DBangkok Closing

Aplikasi Android sederhana buat kasir dan rekap closing penjualan harian (Expo / React Native).

## Build APK
Setiap push ke `main` otomatis build APK lewat GitHub Actions.
Buka tab **Actions**, pilih run terbaru, lalu download artifact `dbangkok-closing-apk`.
Bisa juga dijalanin manual lewat **Run workflow**.

APK ditandatangani pakai debug keystore, cocok buat dipakai sendiri, bukan buat upload ke Play Store.

## Jalanin lokal
```
npm install
npx expo start
```
