// Helper format tanggal, rupiah, angka, dan CSV. Tanpa dependensi, aman dites di Node.

export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const pad = (n) => (n < 10 ? '0' + n : '' + n);

export const rp = (n) => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-' : '') + 'Rp ' + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

// Ambil angka bulat dari teks input ("Rp 12.500" -> 12500). Kosong/invalid -> 0.
export const onlyNum = (s) => {
  const n = parseInt(String(s ?? '').replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

export const dateKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

// Tanggal "hari buka" dari sebuah waktu. startHour = jam ganti hari (0 = tengah malam).
// Contoh startHour 4: penjualan jam 00:30 tetap dihitung ke hari sebelumnya.
export const businessDate = (ms = Date.now(), startHour = 0) =>
  dateKey(new Date(ms - (Number(startHour) || 0) * 3600000));

export const parseKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const prettyDate = (k) => {
  const d = parseKey(k);
  return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
};

export const shortDate = (k) => {
  const d = parseKey(k);
  return HARI[d.getDay()].slice(0, 3) + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3);
};

export const timeStr = (ts) => {
  const d = new Date(ts);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
};

export const monthKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);

export const prettyMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return BULAN[m - 1] + ' ' + y;
};

export const shiftMonth = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
};

// Nama file backup: kasir-backup-2026-12-21-2300.json
export const stamp = (d = new Date()) => dateKey(d) + '-' + pad(d.getHours()) + pad(d.getMinutes());

// Sel CSV (pemisah titik koma, cocok buat Excel Indonesia). Teks yang diawali = + - @ diberi
// tanda petik di depan supaya tidak dibaca sebagai rumus.
export const csvCell = (v) => {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// "1500000" -> "1.500.000" (buat tampilan di kotak input uang)
export const groupDigits = (s) => String(s ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Emoji buah/minuman dari nama menu supaya kasir cepat mengenali. null kalau tidak dikenal.
const EMOJI = [
  [/jeruk nipis|lemon|lime/i, '🍋'],
  [/mangga|mango/i, '🥭'],
  [/jambu|guava/i, '🍏'],
  [/apel|apple/i, '🍎'],
  [/jeruk|orange/i, '🍊'],
  [/semangka/i, '🍉'],
  [/melon/i, '🍈'],
  [/nanas|nenas|pineapple/i, '🍍'],
  [/anggur|grape/i, '🍇'],
  [/pisang|banana/i, '🍌'],
  [/stroberi|strawberry/i, '🍓'],
  [/kelapa|coconut/i, '🥥'],
  [/alpukat|avocado/i, '🥑'],
  [/kiwi/i, '🥝'],
  [/persik|peach/i, '🍑'],
  [/ceri|cherry/i, '🍒'],
  [/\bpir\b|pear/i, '🍐'],
  [/sambal|cabe|cabai|pedas|rujak/i, '🌶️'],
  [/\b(es|jus|juice|teh|kopi|susu|boba|minum)\b/i, '🥤'],
];
export const emojiFor = (name) => {
  const n = String(name || '');
  for (const [re, e] of EMOJI) if (re.test(n)) return e;
  return null;
};

export const initialOf = (name) => (String(name || '').trim()[0] || '?').toUpperCase();
