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

// Tanggal "hari buka" dari sebuah waktu. startMin = menit sejak tengah malam saat hari baru dimulai
// (0 = tengah malam). Contoh 270 (04:30): penjualan jam 00:30 tetap dihitung ke hari sebelumnya.
export const businessDate = (ms = Date.now(), startMin = 0) =>
  dateKey(new Date(ms - (Number(startMin) || 0) * 60000));

export const MAX_DAY_START = 24 * 60 - 1; // sampai 23:59 (format 24 jam)

// Baca pengaturan jam ganti hari. Pengaturan lama (day_start_hour, dalam jam) tetap dipahami.
export const dayStartMinutes = (settings) => {
  const s = settings || {};
  let v = parseInt(s.day_start_min, 10);
  if (isNaN(v)) v = (parseInt(s.day_start_hour, 10) || 0) * 60;
  return Math.min(MAX_DAY_START, Math.max(0, v));
};

export const minToHHMM = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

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

// Angka ringkas buat sumbu grafik: 18000 -> "18rb", 1250000 -> "1,25jt"
export const compactRp = (n) => {
  const v = Math.round(Number(n) || 0);
  if (v >= 1000000) return String(Math.round((v / 1000000) * 100) / 100).replace('.', ',') + 'jt';
  if (v >= 1000) return String(Math.round((v / 1000) * 10) / 10).replace('.', ',') + 'rb';
  return String(v);
};

// Batas atas sumbu yang "bulat": 18.000 -> 20.000, 130.000 -> 150.000
export const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
};

// ---------------------------------------------------------------- ringkasan laporan


// Dari daftar hari ({date, omzet, n}) cari hari terbaik dan hari dalam seminggu yang biasanya paling ramai.
// Butuh minimal 3 hari yang ada penjualan, kalau kurang tidak ada kesimpulan.
export function insights(days) {
  const sel = (days || []).filter((d) => d.omzet > 0);
  if (sel.length < 3) return null;
  const best = sel.reduce((a, b) => (b.omzet > a.omzet ? b : a));
  const g = {};
  sel.forEach((d) => {
    const w = parseKey(d.date).getDay();
    g[w] = g[w] || { sum: 0, n: 0 };
    g[w].sum += d.omzet;
    g[w].n += 1;
  });
  let bw = null;
  Object.keys(g).forEach((w) => {
    const avg = Math.round(g[w].sum / g[w].n);
    if (!bw || avg > bw.avg) bw = { weekday: Number(w), name: HARI[w], avg, n: g[w].n };
  });
  return { best: { date: best.date, omzet: best.omzet }, weekday: bw };
}

// Total per bulan untuk satu tahun (12 elemen), dari daftar hari
export function monthTotals(days, year) {
  const out = Array.from({ length: 12 }, (_, i) => ({ k: year + '-' + pad(i + 1), month: i + 1, omzet: 0, n: 0 }));
  (days || []).forEach((d) => {
    if (String(d.date).slice(0, 4) !== String(year)) return;
    const m = Number(String(d.date).slice(5, 7));
    if (m >= 1 && m <= 12) {
      out[m - 1].omzet += d.omzet || 0;
      out[m - 1].n += d.n || 0;
    }
  });
  return out;
}

// Tujuh hari berakhir di `endKey` (urut lama ke baru)
export function lastDays(endKey, count = 7) {
  const end = parseKey(endKey);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (count - 1 - i));
    return dateKey(d);
  });
}
