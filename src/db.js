// Lapisan database SQLite (offline, tersimpan di HP). Tidak meng-import modul Expo sama sekali,
// jadi semua fungsi di sini menerima objek `db` dengan API async ala expo-sqlite
// (execAsync, runAsync, getAllAsync, getFirstAsync, withTransactionAsync) dan bisa dites di Node.

import { csvCell, businessDate, timeStr, glyphFor } from './format.js';

export const APP_ID = 'kasir-closing';
export const BACKUP_VERSION = 1;
export const SCHEMA_VERSION = 3;
export const DEFAULT_BUSINESS_NAME = 'Usaha Saya';

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS menu (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS trx (
  id TEXT PRIMARY KEY NOT NULL,
  ts INTEGER NOT NULL,
  date TEXT NOT NULL,
  pay TEXT NOT NULL,
  total INTEGER NOT NULL,
  received INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trx_date ON trx(date);
CREATE TABLE IF NOT EXISTS trx_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trx_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_trx ON trx_items(trx_id);
CREATE TABLE IF NOT EXISTS daily (
  date TEXT PRIMARY KEY NOT NULL,
  modal INTEGER NOT NULL DEFAULT 0,
  counted INTEGER,
  note TEXT
);
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY NOT NULL,
  date TEXT NOT NULL,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exp_date ON expenses(date);
`;

const DEFAULT_MENU = [
  { id: 'm1', name: 'Mangga Bangkok', price: 18000, icon: 'fruit:mangga' },
  { id: 'm2', name: 'Jambu Bangkok', price: 15000, icon: 'fruit:jambu' },
];

const newId = (prefix = '') => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------------------------------------------------------------- init

// Tambah kolom ke tabel lama kalau belum ada (migrasi dari versi database sebelumnya).
async function ensureColumn(db, table, column, ddl) {
  const cols = await db.getAllAsync('PRAGMA table_info(' + table + ')');
  if (!cols.some((c) => c.name === column)) {
    await db.execAsync('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + ddl);
  }
}

export async function initDb(db) {
  await db.execAsync(SCHEMA);
  await ensureColumn(db, 'daily', 'note', 'TEXT'); // v2: catatan closing
  await ensureColumn(db, 'menu', 'icon', 'TEXT'); // v3: ikon menu pilihan sendiri
  await ensureColumn(db, 'menu', 'color', 'TEXT');
  const v = await db.getFirstAsync('PRAGMA user_version');
  if (!v || Number(v.user_version) < SCHEMA_VERSION) {
    // Menu lama yang tadinya otomatis bergambar buah tetap bergambar sama, sisanya pakai huruf awal.
    const old = await db.getAllAsync('SELECT id, name FROM menu WHERE icon IS NULL');
    for (const m of old) {
      const g = glyphFor(m.name);
      await db.runAsync("UPDATE menu SET icon = ?, color = COALESCE(color, '') WHERE id = ?", [g ? 'fruit:' + g : '', m.id]);
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
  const seeded = await db.getFirstAsync("SELECT value FROM settings WHERE key = 'seeded'");
  if (!seeded) {
    await db.withTransactionAsync(async () => {
      await db.runAsync("INSERT OR IGNORE INTO settings (key, value) VALUES ('business_name', ?)", [DEFAULT_BUSINESS_NAME]);
      let sort = 1;
      for (const m of DEFAULT_MENU) {
        await db.runAsync('INSERT OR IGNORE INTO menu (id, name, price, sort, icon, color) VALUES (?, ?, ?, ?, ?, \'\')', [m.id, m.name, m.price, sort++, m.icon]);
      }
      await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', '1')");
    });
  }
}

// ---------------------------------------------------------------- pengaturan

export async function getSettings(db) {
  const rows = await db.getAllAsync('SELECT key, value FROM settings');
  const o = {};
  rows.forEach((r) => (o[r.key] = r.value));
  return o;
}

export async function setSetting(db, key, value) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, String(value)]
  );
}

// ---------------------------------------------------------------- menu

export const listMenu = (db) => db.getAllAsync('SELECT id, name, price, icon, color FROM menu ORDER BY sort, rowid');

export async function addMenu(db, { name, price, icon = '', color = '' }) {
  const id = newId('m');
  await db.runAsync(
    'INSERT INTO menu (id, name, price, sort, icon, color) VALUES (?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM menu), ?, ?)',
    [id, name, price, icon, color]
  );
  return id;
}

export const updateMenu = (db, id, { name, price }) =>
  db.runAsync('UPDATE menu SET name = ?, price = ? WHERE id = ?', [name, price, id]);

// Tampilan menu: ikon ('' = huruf awal, 'fruit:xxx', atau nama ikon) dan kunci warna ('' = otomatis).
export const setMenuLook = (db, id, { icon, color }) =>
  db.runAsync('UPDATE menu SET icon = ?, color = ? WHERE id = ?', [icon || '', color || '', id]);

export const clearMenu = (db) => db.runAsync('DELETE FROM menu');

export const deleteMenu = (db, id) => db.runAsync('DELETE FROM menu WHERE id = ?', [id]);

// Geser menu ke atas (dir = -1) atau ke bawah (dir = 1). Urutan dinomori ulang supaya tidak ada nomor kembar.
export async function moveMenu(db, id, dir) {
  const rows = await db.getAllAsync('SELECT id FROM menu ORDER BY sort, rowid');
  const i = rows.findIndex((r) => r.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= rows.length) return false;
  const ids = rows.map((r) => r.id);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await db.withTransactionAsync(async () => {
    for (let k = 0; k < ids.length; k++) await db.runAsync('UPDATE menu SET sort = ? WHERE id = ?', [k + 1, ids[k]]);
  });
  return true;
}

// ---------------------------------------------------------------- transaksi

export async function addTrx(db, { items, pay, received, dayStartMin = 0 }) {
  const now = Date.now();
  const id = `${now}-${Math.random().toString(36).slice(2, 6)}`;
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO trx (id, ts, date, pay, total, received) VALUES (?, ?, ?, ?, ?, ?)', [
      id,
      now,
      businessDate(now, dayStartMin),
      pay,
      total,
      received || 0,
    ]);
    for (const it of items) {
      await db.runAsync('INSERT INTO trx_items (trx_id, name, price, qty) VALUES (?, ?, ?, ?)', [id, it.name, it.price, it.qty]);
    }
  });
  return id;
}

export async function listTrx(db, date) {
  const trx = await db.getAllAsync('SELECT id, ts, date, pay, total, received FROM trx WHERE date = ? ORDER BY ts, rowid', [date]);
  const items = await db.getAllAsync(
    'SELECT trx_id, name, price, qty FROM trx_items WHERE trx_id IN (SELECT id FROM trx WHERE date = ?) ORDER BY id',
    [date]
  );
  const by = {};
  items.forEach((i) => (by[i.trx_id] = by[i.trx_id] || []).push({ name: i.name, price: i.price, qty: i.qty }));
  return trx.map((t) => ({ ...t, items: by[t.id] || [] }));
}

export async function deleteTrx(db, id) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM trx_items WHERE trx_id = ?', [id]);
    await db.runAsync('DELETE FROM trx WHERE id = ?', [id]);
  });
}

export async function dayStats(db, date) {
  const r = await db.getFirstAsync('SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS omzet FROM trx WHERE date = ?', [date]);
  return { n: Number(r?.n) || 0, omzet: Number(r?.omzet) || 0 };
}

export async function countTrx(db) {
  const r = await db.getFirstAsync('SELECT COUNT(*) AS n FROM trx');
  return Number(r?.n) || 0;
}

// ---------------------------------------------------------------- kas harian & pengeluaran

export async function getDaily(db, date) {
  const r = await db.getFirstAsync('SELECT modal, counted, note FROM daily WHERE date = ?', [date]);
  return {
    modal: r ? Number(r.modal) || 0 : 0,
    counted: r && r.counted != null ? Number(r.counted) : null,
    note: r && r.note ? String(r.note) : '',
  };
}

export const setModal = (db, date, v) =>
  db.runAsync('INSERT INTO daily (date, modal) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET modal = excluded.modal', [date, v]);

// v = null artinya belum dihitung
export const setCounted = (db, date, v) =>
  db.runAsync('INSERT INTO daily (date, counted) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET counted = excluded.counted', [date, v]);

// Catatan closing (misalnya penyebab selisih). Teks kosong dihapus jadi NULL.
export const setNote = (db, date, text) =>
  db.runAsync('INSERT INTO daily (date, note) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET note = excluded.note', [
    date,
    String(text || '').trim() ? String(text).slice(0, 300) : null,
  ]);

export const listExpenses = (db, date) =>
  db.getAllAsync('SELECT id, label, amount FROM expenses WHERE date = ? ORDER BY rowid', [date]);

export async function addExpense(db, date, label, amount) {
  const id = newId('e');
  await db.runAsync('INSERT INTO expenses (id, date, label, amount) VALUES (?, ?, ?, ?)', [id, date, label, amount]);
  return id;
}

export const deleteExpense = (db, id) => db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);

// ---------------------------------------------------------------- laporan bulanan

export const monthReport = (db, ym) => rangeReport(db, ym + '-01', ym + '-31');

// Laporan untuk rentang tanggal bebas (from..to, keduanya ikut). Rentang tanggal (bukan LIKE) supaya
// indeks tanggal terpakai. Kunci tanggal selalu YYYY-MM-DD berisi nol di depan.
export async function rangeReport(db, from, to) {
  const days = await db.getAllAsync(
    'SELECT date, COUNT(*) AS n, SUM(total) AS omzet FROM trx WHERE date BETWEEN ? AND ? GROUP BY date',
    [from, to]
  );
  const exp = await db.getAllAsync('SELECT date, SUM(amount) AS keluar FROM expenses WHERE date BETWEEN ? AND ? GROUP BY date', [from, to]);
  const top = await db.getAllAsync(
    `SELECT i.name AS name, SUM(i.qty) AS qty, SUM(i.qty * i.price) AS sum
       FROM trx_items i JOIN trx t ON t.id = i.trx_id
      WHERE t.date BETWEEN ? AND ? GROUP BY i.name ORDER BY qty DESC, name`,
    [from, to]
  );
  const map = {};
  days.forEach((d) => (map[d.date] = { date: d.date, n: Number(d.n), omzet: Number(d.omzet), keluar: 0 }));
  exp.forEach((e) => {
    map[e.date] = map[e.date] || { date: e.date, n: 0, omzet: 0, keluar: 0 };
    map[e.date].keluar = Number(e.keluar);
  });
  const list = Object.values(map).sort((a, b) => (a.date < b.date ? 1 : -1));
  const sum = (k) => list.reduce((s, d) => s + d[k], 0);
  return {
    days: list,
    top: top.map((t) => ({ name: t.name, qty: Number(t.qty), sum: Number(t.sum) })),
    n: sum('n'),
    omzet: sum('omzet'),
    keluar: sum('keluar'),
  };
}

// ---------------------------------------------------------------- export

export async function exportAll(db) {
  const settings = await db.getAllAsync("SELECT key, value FROM settings WHERE key NOT IN ('last_backup')");
  const menu = await db.getAllAsync('SELECT id, name, price, sort, icon, color FROM menu ORDER BY sort, rowid');
  const trxRows = await db.getAllAsync('SELECT id, ts, date, pay, total, received FROM trx ORDER BY ts, rowid');
  const items = await db.getAllAsync('SELECT trx_id, name, price, qty FROM trx_items ORDER BY id');
  const daily = await db.getAllAsync('SELECT date, modal, counted, note FROM daily ORDER BY date');
  const expenses = await db.getAllAsync('SELECT id, date, label, amount FROM expenses ORDER BY date, rowid');
  const by = {};
  items.forEach((i) => (by[i.trx_id] = by[i.trx_id] || []).push({ name: i.name, price: i.price, qty: i.qty }));
  const trx = trxRows.map((t) => ({ ...t, items: by[t.id] || [] }));
  return {
    app: APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    counts: { menu: menu.length, trx: trx.length, daily: daily.length, expenses: expenses.length },
    data: { settings, menu, trx, daily, expenses },
  };
}

export async function exportCsv(db) {
  const rows = await db.getAllAsync(
    `SELECT t.date AS date, t.ts AS ts, t.id AS id, t.pay AS pay, i.name AS name, i.price AS price, i.qty AS qty
       FROM trx t JOIN trx_items i ON i.trx_id = t.id ORDER BY t.ts, t.rowid, i.id`
  );
  const lines = [['Tanggal', 'Jam', 'ID Transaksi', 'Metode', 'Item', 'Harga', 'Qty', 'Subtotal'].join(';')];
  rows.forEach((r) =>
    lines.push(
      [r.date, timeStr(r.ts), r.id, r.pay, r.name, r.price, r.qty, r.price * r.qty].map(csvCell).join(';')
    )
  );
  // BOM supaya Excel membaca UTF-8 dengan benar
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- import

const int = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : 0;
};
const str = (v, max = 200) => String(v ?? '').slice(0, max);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const arr = (v) => (Array.isArray(v) ? v : []);

// Validasi dan rapikan isi file backup. Melempar Error berbahasa Indonesia kalau file tidak cocok.
export function parseBackup(input) {
  let obj = input;
  if (typeof input === 'string') {
    try {
      obj = JSON.parse(input.replace(/^\uFEFF/, ''));
    } catch (_e) {
      throw new Error('File bukan backup yang valid (bukan JSON).');
    }
  }
  if (!obj || typeof obj !== 'object' || obj.app !== APP_ID || !obj.data || typeof obj.data !== 'object') {
    throw new Error('File ini bukan backup dari aplikasi Kasir Closing.');
  }
  if (int(obj.version) > BACKUP_VERSION) {
    throw new Error('Backup dibuat dari versi aplikasi yang lebih baru. Update aplikasinya dulu.');
  }
  const d = obj.data;
  const settings = arr(d.settings)
    .filter((s) => s && typeof s.key === 'string' && s.key && !['seeded', 'last_backup'].includes(s.key))
    .map((s) => ({ key: str(s.key, 60), value: str(s.value, 500) }));
  const menu = arr(d.menu)
    .filter((m) => m && m.id && str(m.name).trim())
    .map((m, i) => {
      const name = str(m.name, 80).trim();
      const g = glyphFor(name);
      const icon = m.icon === undefined || m.icon === null ? (g ? 'fruit:' + g : '') : str(m.icon, 30).replace(/[^a-z0-9:-]/gi, '');
      const color = str(m.color, 12).replace(/[^a-z]/gi, '');
      return { id: str(m.id, 60), name, price: Math.max(0, int(m.price)), sort: int(m.sort) || i + 1, icon, color };
    });
  const trx = arr(d.trx)
    .filter((t) => t && t.id && isDate(t.date))
    .map((t) => {
      const items = arr(t.items)
        .filter((i) => i && str(i.name).trim() && int(i.qty) > 0)
        .map((i) => ({ name: str(i.name, 80).trim(), price: Math.max(0, int(i.price)), qty: int(i.qty) }));
      return {
        id: str(t.id, 60),
        ts: int(t.ts),
        date: t.date,
        pay: t.pay === 'QRIS' ? 'QRIS' : 'Tunai',
        total: items.reduce((s, i) => s + i.price * i.qty, 0),
        received: Math.max(0, int(t.received)),
        items,
      };
    })
    .filter((t) => t.items.length > 0);
  const daily = arr(d.daily)
    .filter((x) => x && isDate(x.date))
    .map((x) => ({
      date: x.date,
      modal: Math.max(0, int(x.modal)),
      counted: x.counted == null ? null : Math.max(0, int(x.counted)),
      note: str(x.note, 300).trim() || null,
    }));
  const expenses = arr(d.expenses)
    .filter((x) => x && x.id && isDate(x.date) && str(x.label).trim())
    .map((x) => ({ id: str(x.id, 60), date: x.date, label: str(x.label, 100).trim(), amount: Math.max(0, int(x.amount)) }));
  return { settings, menu, trx, daily, expenses };
}

// mode: 'merge'   = gabung, data yang sudah ada di HP dipertahankan (yang punya ID sama dilewati)
//       'replace' = timpa, semua data di HP diganti isi backup
export async function importAll(db, input, mode = 'merge') {
  const p = parseBackup(input);
  const res = { menu: 0, trx: 0, trxSkipped: 0, daily: 0, expenses: 0 };
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      await db.execAsync(
        "DELETE FROM trx_items; DELETE FROM trx; DELETE FROM menu; DELETE FROM daily; DELETE FROM expenses; DELETE FROM settings WHERE key <> 'last_backup';"
      );
    }
    for (const s of p.settings) {
      await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [s.key, s.value]);
    }
    for (const m of p.menu) {
      const r = await db.runAsync('INSERT OR IGNORE INTO menu (id, name, price, sort, icon, color) VALUES (?, ?, ?, ?, ?, ?)', [m.id, m.name, m.price, m.sort, m.icon, m.color]);
      res.menu += r.changes || 0;
    }
    for (const t of p.trx) {
      const r = await db.runAsync('INSERT OR IGNORE INTO trx (id, ts, date, pay, total, received) VALUES (?, ?, ?, ?, ?, ?)', [
        t.id, t.ts, t.date, t.pay, t.total, t.received,
      ]);
      if (!r.changes) {
        res.trxSkipped++;
        continue;
      }
      res.trx++;
      for (const i of t.items) {
        await db.runAsync('INSERT INTO trx_items (trx_id, name, price, qty) VALUES (?, ?, ?, ?)', [t.id, i.name, i.price, i.qty]);
      }
    }
    for (const x of p.daily) {
      const r = await db.runAsync('INSERT OR IGNORE INTO daily (date, modal, counted, note) VALUES (?, ?, ?, ?)', [x.date, x.modal, x.counted, x.note]);
      res.daily += r.changes || 0;
    }
    for (const x of p.expenses) {
      const r = await db.runAsync('INSERT OR IGNORE INTO expenses (id, date, label, amount) VALUES (?, ?, ?, ?)', [x.id, x.date, x.label, x.amount]);
      res.expenses += r.changes || 0;
    }
    // Pastikan pengaturan dasar ada dan menu bawaan tidak muncul lagi setelah import
    await db.runAsync("INSERT OR IGNORE INTO settings (key, value) VALUES ('business_name', ?)", [DEFAULT_BUSINESS_NAME]);
    await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', '1')");
  });
  return res;
}

// Hapus semua transaksi, kas harian, dan pengeluaran. Menu dan pengaturan tetap.
export async function wipeTransactions(db) {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM trx_items; DELETE FROM trx; DELETE FROM daily; DELETE FROM expenses;');
  });
}
