import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  initDb, getSettings, setSetting, listMenu, addMenu, updateMenu, deleteMenu,
  addTrx, listTrx, deleteTrx, dayStats, countTrx, getDaily, setModal, setCounted,
  listExpenses, addExpense, deleteExpense, monthReport, exportAll, exportCsv, setNote, SCHEMA_VERSION, rangeReport, moveMenu,
  parseBackup, importAll, wipeTransactions, setMenuLook, clearMenu,
} from '../src/db.js';
import { onlyNum, rp, csvCell, groupDigits, glyphFor, initialOf, businessDate, compactRp, niceMax, insights, monthTotals, lastDays, dayStartMinutes, minToHHMM, dateKey, shiftMonth, monthKey } from '../src/format.js';

// Adapter: bikin DatabaseSync (node:sqlite) terlihat seperti API async expo-sqlite
function makeDb() {
  const d = new DatabaseSync(':memory:');
  const flat = (p) => (Array.isArray(p[0]) ? p[0] : p);
  return {
    execAsync: async (s) => d.exec(s),
    runAsync: async (s, ...p) => {
      const r = d.prepare(s).run(...flat(p));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getAllAsync: async (s, ...p) => d.prepare(s).all(...flat(p)).map((r) => ({ ...r })),
    getFirstAsync: async (s, ...p) => {
      const r = d.prepare(s).get(...flat(p));
      return r ? { ...r } : null;
    },
    withTransactionAsync: async (fn) => {
      d.exec('BEGIN');
      try {
        await fn();
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const fresh = async () => {
  const db = makeDb();
  await initDb(db);
  return db;
};

const sale = (db, items, pay = 'Tunai', received = 0) => addTrx(db, { items, pay, received });

test('init: seed menu bawaan dan tidak seed ulang', async () => {
  const db = await fresh();
  let m = await listMenu(db);
  assert.deepEqual(m.map((x) => [x.name, x.price]), [['Mangga Bangkok', 18000], ['Jambu Bangkok', 15000]]);
  assert.equal((await getSettings(db)).business_name, 'Usaha Saya');
  await deleteMenu(db, 'm1');
  await deleteMenu(db, 'm2');
  await initDb(db); // buka ulang aplikasi
  assert.equal((await listMenu(db)).length, 0);
});

test('menu: tambah, edit, hapus, urutan', async () => {
  const db = await fresh();
  const id = await addMenu(db, { name: 'Rujak', price: 12000 });
  await updateMenu(db, id, { name: 'Rujak Buah', price: 13000 });
  let m = await listMenu(db);
  assert.equal(m[2].name, 'Rujak Buah');
  assert.equal(m[2].price, 13000);
  await deleteMenu(db, id);
  assert.equal((await listMenu(db)).length, 2);
});

test('transaksi: simpan, daftar, statistik, hapus', async () => {
  const db = await fresh();
  const id = await sale(db, [{ name: 'Mangga Bangkok', price: 18000, qty: 2 }, { name: 'Jambu Bangkok', price: 15000, qty: 1 }], 'Tunai', 60000);
  await sale(db, [{ name: 'Jambu Bangkok', price: 15000, qty: 3 }], 'QRIS');
  const today = new Date();
  const k = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const list = await listTrx(db, k);
  assert.equal(list.length, 2);
  assert.equal(list[0].total, 51000);
  assert.equal(list[0].received, 60000);
  assert.equal(list[0].items.length, 2);
  assert.deepEqual(await dayStats(db, k), { n: 2, omzet: 96000 });
  await deleteTrx(db, id);
  assert.equal(await countTrx(db), 1);
  assert.equal((await listTrx(db, k)).length, 1);
  const orphan = await db.getFirstAsync('SELECT COUNT(*) AS n FROM trx_items WHERE trx_id = ?', [id]);
  assert.equal(orphan.n, 0);
});

test('transaksi gagal di tengah jalan di-rollback', async () => {
  const db = await fresh();
  await assert.rejects(() => sale(db, [{ name: 'X', price: 1000, qty: 1 }, { name: null, price: 1, qty: 1 }]));
  assert.equal(await countTrx(db), 0);
});

test('kas harian dan pengeluaran', async () => {
  const db = await fresh();
  assert.deepEqual(await getDaily(db, '2026-12-21'), { modal: 0, counted: null, note: '' });
  await setModal(db, '2026-12-21', 50000);
  await setCounted(db, '2026-12-21', 123000);
  await setModal(db, '2026-12-21', 70000);
  assert.deepEqual(await getDaily(db, '2026-12-21'), { modal: 70000, counted: 123000, note: '' });
  await setCounted(db, '2026-12-21', null);
  assert.equal((await getDaily(db, '2026-12-21')).counted, null);
  const e = await addExpense(db, '2026-12-21', 'Plastik', 5000);
  await addExpense(db, '2026-12-21', 'Es batu', 7000);
  assert.equal((await listExpenses(db, '2026-12-21')).length, 2);
  await deleteExpense(db, e);
  assert.deepEqual((await listExpenses(db, '2026-12-21')).map((x) => x.label), ['Es batu']);
});

test('laporan bulanan: omzet, pengeluaran, item terlaris, hari tanpa penjualan', async () => {
  const db = await fresh();
  const put = async (date, items) => {
    const id = await sale(db, items);
    await db.runAsync('UPDATE trx SET date = ? WHERE id = ?', [date, id]);
  };
  await put('2026-12-01', [{ name: 'A', price: 10000, qty: 2 }]);
  await put('2026-12-01', [{ name: 'B', price: 5000, qty: 1 }]);
  await put('2026-12-15', [{ name: 'A', price: 10000, qty: 1 }]);
  await put('2026-11-30', [{ name: 'A', price: 10000, qty: 9 }]);
  await addExpense(db, '2026-12-01', 'x', 3000);
  await addExpense(db, '2026-12-20', 'y', 4000);
  const r = await monthReport(db, '2026-12');
  assert.equal(r.n, 3);
  assert.equal(r.omzet, 35000);
  assert.equal(r.keluar, 7000);
  assert.deepEqual(r.days.map((d) => d.date), ['2026-12-20', '2026-12-15', '2026-12-01']);
  assert.deepEqual(r.top.map((t) => [t.name, t.qty, t.sum]), [['A', 3, 30000], ['B', 1, 5000]]);
});

test('export lalu import (timpa) ke database kosong menghasilkan data identik', async () => {
  const a = await fresh();
  await setSetting(a, 'business_name', 'Toko Buah Sari');
  await sale(a, [{ name: 'Mangga Bangkok', price: 18000, qty: 2 }], 'Tunai', 40000);
  await sale(a, [{ name: 'Jambu Bangkok', price: 15000, qty: 1 }], 'QRIS');
  await setModal(a, '2026-12-21', 50000);
  await setCounted(a, '2026-12-21', 99000);
  await addExpense(a, '2026-12-21', 'Plastik', 5000);
  const dump = await exportAll(a);
  assert.equal(dump.app, 'kasir-closing');
  assert.equal(dump.counts.trx, 2);
  const text = JSON.stringify(dump);

  const b = await fresh();
  await sale(b, [{ name: 'Sampah', price: 1, qty: 1 }]);
  const res = await importAll(b, text, 'replace');
  assert.equal(res.trx, 2);
  const again = await exportAll(b);
  assert.deepEqual(again.data, dump.data);
  assert.equal((await getSettings(b)).business_name, 'Toko Buah Sari');
});

test('import gabung: tidak menggandakan transaksi, data lama di HP dipertahankan', async () => {
  const a = await fresh();
  await sale(a, [{ name: 'Mangga Bangkok', price: 18000, qty: 1 }]);
  const dump = JSON.stringify(await exportAll(a));
  const b = await fresh();
  await sale(b, [{ name: 'Lokal', price: 2000, qty: 1 }]);
  const r1 = await importAll(b, dump, 'merge');
  assert.equal(r1.trx, 1);
  assert.equal(await countTrx(b), 2);
  const r2 = await importAll(b, dump, 'merge'); // import dua kali
  assert.equal(r2.trx, 0);
  assert.equal(r2.trxSkipped, 1);
  assert.equal(await countTrx(b), 2);
  const items = await db_items(b);
  assert.equal(items, 2);
});
async function db_items(db) {
  return (await db.getFirstAsync('SELECT COUNT(*) AS n FROM trx_items')).n;
}

test('import menolak file yang salah dan tidak mengubah data', async () => {
  const db = await fresh();
  await sale(db, [{ name: 'A', price: 1000, qty: 1 }]);
  await assert.rejects(() => importAll(db, 'bukan json', 'replace'), /bukan JSON/);
  await assert.rejects(() => importAll(db, '{"app":"lain","data":{}}', 'replace'), /bukan backup/);
  await assert.rejects(() => importAll(db, JSON.stringify({ app: 'kasir-closing', version: 99, data: {} }), 'replace'), /lebih baru/);
  assert.equal(await countTrx(db), 1);
});

test('parseBackup membersihkan data rusak dan menghitung ulang total', () => {
  const p = parseBackup({
    app: 'kasir-closing', version: 1,
    data: {
      menu: [{ id: 'x', name: '  Es  ', price: -5 }, { id: 'y', name: '' }],
      trx: [
        { id: 't1', ts: 1, date: '2026-12-01', pay: 'aneh', total: 999999, items: [{ name: 'A', price: 1000, qty: 2 }, { name: 'B', price: 5, qty: 0 }] },
        { id: 't2', date: 'kemarin', items: [{ name: 'A', price: 1, qty: 1 }] },
        { id: 't3', date: '2026-12-02', items: [] },
      ],
    },
  });
  assert.deepEqual(p.menu, [{ id: 'x', name: 'Es', price: 0, sort: 1, icon: 'fruit:minum', color: '' }]);
  assert.equal(p.trx.length, 1);
  assert.equal(p.trx[0].total, 2000);
  assert.equal(p.trx[0].pay, 'Tunai');
  assert.equal(p.trx[0].items.length, 1);
});

test('CSV: header, pemisah titik koma, proteksi rumus, kutip', async () => {
  const db = await fresh();
  await sale(db, [{ name: '=HYPERLINK("x")', price: 1000, qty: 2 }, { name: 'Es; "dingin"', price: 500, qty: 1 }]);
  const csv = await exportCsv(db);
  assert.ok(csv.startsWith('\uFEFFTanggal;Jam;ID Transaksi;Metode;Item;Harga;Qty;Subtotal\r\n'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes("'=HYPERLINK"));
  assert.ok(lines[2].includes('"Es; ""dingin"""'));
  assert.ok(lines[1].endsWith(';1000;2;2000'));
});

test('hapus semua transaksi: menu dan pengaturan tetap', async () => {
  const db = await fresh();
  await sale(db, [{ name: 'A', price: 1, qty: 1 }]);
  await setModal(db, '2026-12-01', 5);
  await addExpense(db, '2026-12-01', 'x', 1);
  await wipeTransactions(db);
  assert.equal(await countTrx(db), 0);
  assert.equal((await listExpenses(db, '2026-12-01')).length, 0);
  assert.equal((await listMenu(db)).length, 2);
});

test('format: rupiah, angka, csvCell', () => {
  assert.equal(rp(1500000), 'Rp 1.500.000');
  assert.equal(rp(-5000), '-Rp 5.000');
  assert.equal(rp(null), 'Rp 0');
  assert.equal(onlyNum('Rp 12.500'), 12500);
  assert.equal(onlyNum(''), 0);
  assert.equal(csvCell(12), '12');
});

test('format: titik ribuan di kotak uang, gambar menu, huruf awal', () => {
  assert.equal(groupDigits('50000'), '50.000');
  assert.equal(groupDigits('1500000'), '1.500.000');
  assert.equal(groupDigits(''), '');
  assert.equal(groupDigits('999'), '999');
  assert.equal(glyphFor('Mangga Bangkok'), 'mangga');
  assert.equal(glyphFor('Jambu Bangkok'), 'jambu');
  assert.equal(glyphFor('Jeruk Nipis'), 'lemon');
  assert.equal(glyphFor('Jeruk Peras'), 'jeruk');
  assert.equal(glyphFor('Es Teh'), 'minum');
  assert.equal(glyphFor('Kerupuk'), null);
  assert.equal(glyphFor(''), null);
  assert.equal(initialOf('  kerupuk'), 'K');
  assert.equal(initialOf(''), '?');
});

// ------------------------------------------------------------------ tambahan: migrasi, catatan, jam ganti hari

test('migrasi: database versi 1 (tanpa kolom note) naik ke versi 2 tanpa kehilangan data', async () => {
  const d = new DatabaseSync(':memory:');
  d.exec(`
    CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE menu (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE trx (id TEXT PRIMARY KEY NOT NULL, ts INTEGER NOT NULL, date TEXT NOT NULL, pay TEXT NOT NULL, total INTEGER NOT NULL, received INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE trx_items (id INTEGER PRIMARY KEY AUTOINCREMENT, trx_id TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL);
    CREATE TABLE daily (date TEXT PRIMARY KEY NOT NULL, modal INTEGER NOT NULL DEFAULT 0, counted INTEGER);
    CREATE TABLE expenses (id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL, label TEXT NOT NULL, amount INTEGER NOT NULL);
    INSERT INTO settings VALUES ('seeded','1'),('business_name','Toko Lama');
    INSERT INTO menu VALUES ('m1','Mangga Bangkok',18000,1);
    INSERT INTO trx VALUES ('t1',1,'2026-12-20','Tunai',36000,50000);
    INSERT INTO trx_items (trx_id,name,price,qty) VALUES ('t1','Mangga Bangkok',18000,2);
    INSERT INTO daily VALUES ('2026-12-20',50000,79000);
    INSERT INTO expenses VALUES ('e1','2026-12-20','Plastik',6000);
    PRAGMA user_version = 1;`);
  const flat = (p) => (Array.isArray(p[0]) ? p[0] : p);
  const db = {
    execAsync: async (s) => d.exec(s),
    runAsync: async (s, ...p) => { const r = d.prepare(s).run(...flat(p)); return { changes: Number(r.changes) }; },
    getAllAsync: async (s, ...p) => d.prepare(s).all(...flat(p)).map((r) => ({ ...r })),
    getFirstAsync: async (s, ...p) => { const r = d.prepare(s).get(...flat(p)); return r ? { ...r } : null; },
    withTransactionAsync: async (fn) => { d.exec('BEGIN'); try { await fn(); d.exec('COMMIT'); } catch (e) { d.exec('ROLLBACK'); throw e; } },
  };
  await initDb(db);
  await initDb(db); // dibuka dua kali harus aman
  assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version, SCHEMA_VERSION);
  assert.deepEqual(await getDaily(db, '2026-12-20'), { modal: 50000, counted: 79000, note: '' });
  assert.equal((await getSettings(db)).business_name, 'Toko Lama');
  assert.equal(await countTrx(db), 1);
  assert.equal((await listMenu(db)).length, 1, 'tidak seed ulang menu');
  assert.equal((await listMenu(db))[0].icon, 'fruit:mangga', 'menu lama keep gambar buah');
  await setNote(db, '2026-12-20', 'selisih karena kembalian');
  assert.equal((await getDaily(db, '2026-12-20')).note, 'selisih karena kembalian');
  assert.equal((await getDaily(db, '2026-12-20')).modal, 50000, 'catatan tidak menimpa modal');
});

test('catatan closing: simpan, kosongkan, batas panjang, ikut backup', async () => {
  const a = await fresh();
  await setNote(a, '2026-12-21', '  uang kembalian kurang seribu  ');
  assert.equal((await getDaily(a, '2026-12-21')).note, '  uang kembalian kurang seribu  '.slice(0, 300));
  await setNote(a, '2026-12-22', 'x'.repeat(500));
  assert.equal((await getDaily(a, '2026-12-22')).note.length, 300);
  await setNote(a, '2026-12-21', '   ');
  assert.equal((await getDaily(a, '2026-12-21')).note, '');
  await setModal(a, '2026-12-22', 1000);
  await setCounted(a, '2026-12-22', 900);
  const dump = await exportAll(a);
  const b = await fresh();
  await importAll(b, JSON.stringify(dump), 'replace');
  assert.deepEqual(await getDaily(b, '2026-12-22'), { modal: 1000, counted: 900, note: 'x'.repeat(300) });
});

test('backup lama (tanpa field note) tetap bisa di-import', async () => {
  const db = await fresh();
  const old = { app: 'kasir-closing', version: 1, data: { daily: [{ date: '2026-12-01', modal: 5000, counted: 9000 }], trx: [], menu: [], expenses: [], settings: [] } };
  const r = await importAll(db, JSON.stringify(old), 'merge');
  assert.equal(r.daily, 1);
  assert.deepEqual(await getDaily(db, '2026-12-01'), { modal: 5000, counted: 9000, note: '' });
});

test('jam ganti hari: penjualan lewat tengah malam masuk hari sebelumnya', () => {
  const at = (h, m) => new Date(2026, 11, 22, h, m).getTime();
  assert.equal(businessDate(at(0, 30), 0), '2026-12-22');
  assert.equal(businessDate(at(0, 30), 240), '2026-12-21');
  assert.equal(businessDate(at(3, 59), 240), '2026-12-21');
  assert.equal(businessDate(at(4, 0), 240), '2026-12-22');
  assert.equal(businessDate(at(23, 59), 240), '2026-12-22');
  // menit bebas, bukan cuma jam bulat
  assert.equal(businessDate(at(3, 29), 210), '2026-12-21');
  assert.equal(businessDate(at(3, 30), 210), '2026-12-22');
  assert.equal(businessDate(at(0, 0), 1), '2026-12-21');
  assert.equal(businessDate(at(0, 1), 1), '2026-12-22');
  assert.equal(businessDate(new Date(2027, 0, 1, 1, 0).getTime(), 240), '2026-12-31', 'lintas tahun');
  assert.equal(businessDate(at(12, 0), '240'), '2026-12-22', 'nilai dari pengaturan berupa string');
  assert.equal(businessDate(at(12, 0), undefined), '2026-12-22');
});

test('addTrx memakai jam ganti hari', async () => {
  const db = await fresh();
  const id = await addTrx(db, { items: [{ name: 'A', price: 1000, qty: 1 }], pay: 'Tunai', received: 0, dayStartMin: 24 * 60 });
  const t = await db.getFirstAsync('SELECT date FROM trx WHERE id = ?', [id]);
  assert.equal(t.date, businessDate(Date.now(), 24 * 60));
  assert.notEqual(t.date, dateKey(new Date()));
});

test('laporan bulan: batas awal/akhir bulan dan bulan lain tidak bocor', async () => {
  const db = await fresh();
  const put = async (date, price) => {
    const id = await sale(db, [{ name: 'A', price, qty: 1 }]);
    await db.runAsync('UPDATE trx SET date = ? WHERE id = ?', [date, id]);
  };
  await put('2026-11-30', 1);
  await put('2026-12-01', 10);
  await put('2026-12-31', 100);
  await put('2027-01-01', 1000);
  const r = await monthReport(db, '2026-12');
  assert.equal(r.omzet, 110);
  assert.deepEqual(r.days.map((d) => d.date), ['2026-12-31', '2026-12-01']);
  assert.equal((await monthReport(db, '2027-01')).omzet, 1000);
  assert.equal((await monthReport(db, '2025-01')).omzet, 0);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(monthKey(new Date(2026, 0, 31)), '2026-01');
});

// ------------------------------------------------------------------ tes acak melawan model

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const seed of [1, 2, 3, 4, 5]) {
  test('acak seed ' + seed + ': database selalu sama dengan model, export lalu import identik', async () => {
    const R = rng(seed);
    const pick = (a) => a[Math.floor(R() * a.length)];
    const db = await fresh();
    const dates = ['2026-12-01', '2026-12-02', '2026-12-15', '2026-12-31', '2027-01-01'];
    const names = ['Mangga Bangkok', 'Jambu Bangkok', 'Rujak; "Pedas"', "Es Teh'"];
    const model = { trx: new Map(), exp: new Map(), daily: new Map() };
    for (let i = 0; i < 120; i++) {
      const op = R();
      if (op < 0.5) {
        const items = Array.from({ length: 1 + Math.floor(R() * 3) }, () => ({ name: pick(names), price: 500 * (1 + Math.floor(R() * 60)), qty: 1 + Math.floor(R() * 5) }));
        const id = await sale(db, items, pick(['Tunai', 'QRIS']), 0);
        const date = pick(dates);
        await db.runAsync('UPDATE trx SET date = ? WHERE id = ?', [date, id]);
        model.trx.set(id, { date, items, total: items.reduce((s, x) => s + x.price * x.qty, 0) });
      } else if (op < 0.65 && model.trx.size) {
        const id = pick([...model.trx.keys()]);
        await deleteTrx(db, id);
        model.trx.delete(id);
      } else if (op < 0.8) {
        const date = pick(dates); const amount = 1000 * (1 + Math.floor(R() * 20));
        const id = await addExpense(db, date, 'biaya', amount);
        model.exp.set(id, { date, amount });
      } else if (op < 0.88 && model.exp.size) {
        const id = pick([...model.exp.keys()]);
        await deleteExpense(db, id);
        model.exp.delete(id);
      } else {
        const date = pick(dates);
        const d0 = model.daily.get(date) || { modal: 0, counted: null, note: '' };
        if (R() < 0.4) { d0.modal = 1000 * Math.floor(R() * 200); await setModal(db, date, d0.modal); }
        else if (R() < 0.7) { d0.counted = R() < 0.2 ? null : 1000 * Math.floor(R() * 300); await setCounted(db, date, d0.counted); }
        else { d0.note = R() < 0.3 ? '' : 'catatan ' + i; await setNote(db, date, d0.note); }
        model.daily.set(date, d0);
      }
    }
    // bandingkan per hari
    for (const date of dates) {
      const mt = [...model.trx.values()].filter((t) => t.date === date);
      const stats = await dayStats(db, date);
      assert.deepEqual(stats, { n: mt.length, omzet: mt.reduce((s, t) => s + t.total, 0) }, 'dayStats ' + date);
      const list = await listTrx(db, date);
      assert.equal(list.length, mt.length);
      assert.equal(list.reduce((s, t) => s + t.total, 0), stats.omzet);
      list.forEach((t) => assert.equal(t.items.reduce((s, i) => s + i.price * i.qty, 0), t.total, 'total = jumlah item'));
      const me = [...model.exp.values()].filter((e) => e.date === date);
      assert.equal((await listExpenses(db, date)).reduce((s, e) => s + e.amount, 0), me.reduce((s, e) => s + e.amount, 0));
      const dd = await getDaily(db, date);
      assert.deepEqual(dd, model.daily.get(date) || { modal: 0, counted: null, note: '' }, 'daily ' + date);
    }
    for (const ym of ['2026-12', '2027-01']) {
      const mt = [...model.trx.values()].filter((t) => t.date.startsWith(ym));
      const rep = await monthReport(db, ym);
      assert.equal(rep.omzet, mt.reduce((s, t) => s + t.total, 0));
      assert.equal(rep.n, mt.length);
      assert.equal(rep.keluar, [...model.exp.values()].filter((e) => e.date.startsWith(ym)).reduce((s, e) => s + e.amount, 0));
      const qty = {}; mt.forEach((t) => t.items.forEach((i) => (qty[i.name] = (qty[i.name] || 0) + i.qty)));
      assert.deepEqual(Object.fromEntries(rep.top.map((x) => [x.name, x.qty])), qty);
    }
    // tidak ada baris item yatim
    assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS n FROM trx_items WHERE trx_id NOT IN (SELECT id FROM trx)')).n, 0);
    // export -> import timpa -> export harus identik; import gabung berulang tidak menggandakan
    const dump = await exportAll(db);
    const copy = await fresh();
    await importAll(copy, JSON.stringify(dump), 'replace');
    assert.deepEqual((await exportAll(copy)).data, dump.data);
    const n = await countTrx(copy);
    await importAll(copy, JSON.stringify(dump), 'merge');
    assert.equal(await countTrx(copy), n);
    assert.deepEqual((await exportAll(copy)).data, dump.data);
    // CSV: baris = jumlah item
    const csv = (await exportCsv(db)).trim().split('\r\n');
    assert.equal(csv.length - 1, dump.data.trx.reduce((s, t) => s + t.items.length, 0));
  });
}

// ------------------------------------------------------------------ performa

test('performa: 5.000 transaksi, semua operasi utama < 400 ms dan memakai indeks', async () => {
  const db = await fresh();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < 5000; i++) {
      const date = '2026-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0');
      await db.runAsync('INSERT INTO trx (id, ts, date, pay, total, received) VALUES (?, ?, ?, ?, ?, ?)', ['t' + i, i, date, 'Tunai', 30000, 0]);
      for (let k = 0; k < 3; k++) await db.runAsync('INSERT INTO trx_items (trx_id, name, price, qty) VALUES (?, ?, ?, ?)', ['t' + i, 'Item' + k, 10000, 1]);
    }
  });
  const time = async (label, fn, max = 400) => {
    const t0 = performance.now(); await fn(); const ms = performance.now() - t0;
    assert.ok(ms < max, label + ' terlalu lambat: ' + ms.toFixed(0) + ' ms');
  };
  await time('dayStats', () => dayStats(db, '2026-06-06'));
  await time('listTrx', () => listTrx(db, '2026-06-06'));
  await time('monthReport', () => monthReport(db, '2026-06'));
  await time('exportAll', () => exportAll(db), 1500);
  await time('exportCsv', () => exportCsv(db), 1500);
  const plan = (await db.getAllAsync("EXPLAIN QUERY PLAN SELECT date, COUNT(*) FROM trx WHERE date BETWEEN '2026-06-01' AND '2026-06-31' GROUP BY date")).map((r) => r.detail).join(' | ');
  assert.match(plan, /idx_trx_date/, 'laporan bulanan harus memakai indeks tanggal: ' + plan);
  const plan2 = (await db.getAllAsync("EXPLAIN QUERY PLAN SELECT * FROM trx_items WHERE trx_id IN (SELECT id FROM trx WHERE date = '2026-06-06')")).map((r) => r.detail).join(' | ');
  assert.match(plan2, /idx_items_trx|idx_trx_date/, plan2);
});

test('dayStartMinutes: baca pengaturan baru, pengaturan lama, dan nilai ngawur', () => {
  assert.equal(dayStartMinutes({}), 0);
  assert.equal(dayStartMinutes(undefined), 0);
  assert.equal(dayStartMinutes({ day_start_min: '210' }), 210);
  assert.equal(dayStartMinutes({ day_start_hour: '4' }), 240, 'pengaturan versi 1.3 (jam) tetap jalan');
  assert.equal(dayStartMinutes({ day_start_hour: '4', day_start_min: '30' }), 30, 'yang baru menang');
  assert.equal(dayStartMinutes({ day_start_min: '-5' }), 0);
  assert.equal(dayStartMinutes({ day_start_min: '99999' }), 1439);
  assert.equal(dayStartMinutes({ day_start_min: '1080' }), 1080);
  assert.equal(dayStartMinutes({ day_start_min: 'abc' }), 0);
  assert.equal(minToHHMM(0), '00:00');
  assert.equal(minToHHMM(210), '03:30');
  assert.equal(minToHHMM(719), '11:59');
  assert.equal(minToHHMM(1080), '18:00');
  assert.equal(minToHHMM(1439), '23:59');
});

test('sumbu grafik: niceMax dan compactRp', () => {
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(18000), 20000);
  assert.equal(niceMax(20000), 20000);
  assert.equal(niceMax(20001), 25000);
  assert.equal(niceMax(81000), 100000);
  assert.equal(niceMax(130000), 150000);
  assert.equal(niceMax(7), 8);
  for (const v of [1, 999, 1000, 18000, 123456, 9999999]) assert.ok(niceMax(v) >= v && niceMax(v) <= v * 2, 'niceMax ' + v);
  assert.equal(compactRp(0), '0');
  assert.equal(compactRp(500), '500');
  assert.equal(compactRp(18000), '18rb');
  assert.equal(compactRp(12500), '12,5rb');
  assert.equal(compactRp(1000000), '1jt');
  assert.equal(compactRp(1250000), '1,25jt');
});

test('rangeReport: rentang bebas lintas bulan, ujung ikut, di luar rentang tidak ikut', async () => {
  const db = await fresh();
  const put = async (date, price, name = 'A') => {
    const id = await sale(db, [{ name, price, qty: 1 }]);
    await db.runAsync('UPDATE trx SET date = ? WHERE id = ?', [date, id]);
  };
  await put('2026-11-29', 1); await put('2026-11-30', 10); await put('2026-12-01', 100, 'B'); await put('2026-12-02', 1000); await put('2026-12-03', 10000);
  await addExpense(db, '2026-12-01', 'x', 7);
  const r = await rangeReport(db, '2026-11-30', '2026-12-02');
  assert.equal(r.omzet, 1110); assert.equal(r.n, 3); assert.equal(r.keluar, 7);
  assert.deepEqual(r.days.map((d) => d.date), ['2026-12-02', '2026-12-01', '2026-11-30']);
  assert.deepEqual(r.top.map((x) => [x.name, x.qty]), [['A', 2], ['B', 1]]);
  assert.equal((await rangeReport(db, '2026-01-01', '2026-12-31')).omzet, 11111, 'setahun');
  assert.equal((await rangeReport(db, '2027-01-01', '2027-12-31')).omzet, 0);
  assert.deepEqual(await monthReport(db, '2026-12'), await rangeReport(db, '2026-12-01', '2026-12-31'));
});

test('moveMenu: geser atas/bawah, batas ujung, nomor urut dirapikan', async () => {
  const db = await fresh();
  const a = await addMenu(db, { name: 'C', price: 1 });
  const b = await addMenu(db, { name: 'D', price: 1 });
  const names = async () => (await listMenu(db)).map((m) => m.name);
  const base = await names();
  assert.deepEqual(base.slice(-2), ['C', 'D']);
  assert.equal(await moveMenu(db, b, -1), true);
  assert.deepEqual((await names()).slice(-2), ['D', 'C']);
  assert.equal(await moveMenu(db, b, 1), true);
  assert.deepEqual((await names()).slice(-2), ['C', 'D']);
  const first = (await listMenu(db))[0].id;
  assert.equal(await moveMenu(db, first, -1), false, 'paling atas tidak bisa naik');
  assert.equal(await moveMenu(db, b, 1), false, 'paling bawah tidak bisa turun');
  assert.equal(await moveMenu(db, 'tidak-ada', 1), false);
  await db.runAsync('UPDATE menu SET sort = 5'); // nomor kembar
  await moveMenu(db, a, -1);
  const sorts = (await db.getAllAsync('SELECT sort FROM menu ORDER BY sort')).map((r) => r.sort);
  assert.deepEqual(sorts, sorts.map((_, i) => i + 1));
  assert.equal((await names()).length, base.length);
});

test('insights, monthTotals, lastDays', () => {
  assert.equal(insights([]), null);
  assert.equal(insights([{ date: '2026-12-01', omzet: 5, n: 1 }, { date: '2026-12-02', omzet: 5, n: 1 }]), null, 'kurang dari 3 hari');
  // 2026-12-21 Senin, 12-22 Selasa, 12-28 Senin, 12-29 Selasa
  const i = insights([
    { date: '2026-12-21', omzet: 100, n: 1 }, { date: '2026-12-22', omzet: 50, n: 1 }, { date: '2026-12-28', omzet: 300, n: 1 },
    { date: '2026-12-29', omzet: 70, n: 1 }, { date: '2026-12-30', omzet: 0, n: 0 },
  ]);
  assert.deepEqual(i.best, { date: '2026-12-28', omzet: 300 });
  assert.equal(i.weekday.name, 'Senin'); assert.equal(i.weekday.avg, 200); assert.equal(i.weekday.n, 2);
  const m = monthTotals([{ date: '2026-01-05', omzet: 10, n: 1 }, { date: '2026-01-20', omzet: 5, n: 2 }, { date: '2026-12-31', omzet: 7, n: 1 }, { date: '2025-12-31', omzet: 99, n: 9 }], 2026);
  assert.equal(m.length, 12); assert.deepEqual([m[0].omzet, m[0].n, m[11].omzet, m[5].omzet], [15, 3, 7, 0]);
  assert.deepEqual(lastDays('2026-03-02', 4), ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  assert.deepEqual(lastDays('2027-01-02', 3), ['2026-12-31', '2027-01-01', '2027-01-02']);
});

test('tampilan menu: ikon dan warna disimpan, ikut backup, menu kosong', async () => {
  const db = await fresh();
  assert.deepEqual((await listMenu(db)).map((m) => m.icon), ['fruit:mangga', 'fruit:jambu']);
  const id = await addMenu(db, { name: 'Kopi Susu', price: 12000 });
  let m = (await listMenu(db)).find((x) => x.id === id);
  assert.equal(m.icon, ''); assert.equal(m.color, '');
  await setMenuLook(db, id, { icon: 'cafe', color: 'biru' });
  m = (await listMenu(db)).find((x) => x.id === id);
  assert.equal(m.icon, 'cafe'); assert.equal(m.color, 'biru');
  const bak = await exportAll(db);
  const db2 = await fresh();
  await importAll(db2, bak);
  m = (await listMenu(db2)).find((x) => x.id === id);
  assert.equal(m.icon, 'cafe'); assert.equal(m.color, 'biru');
  // backup lama tanpa ikon: menu buah tetap bergambar, lainnya huruf awal
  const old = { app: 'kasir-closing', version: 1, data: { menu: [{ id: 'a', name: 'Jeruk Peras', price: 5000 }, { id: 'b', name: 'Kerupuk', price: 1000 }], trx: [], daily: [], expenses: [], settings: [] } };
  const p = parseBackup(JSON.stringify(old));
  assert.deepEqual(p.menu.map((x) => x.icon), ['fruit:jeruk', '']);
  // input aneh dibersihkan
  const bad = { app: 'kasir-closing', version: 1, data: { menu: [{ id: 'z', name: 'X', price: 1, icon: '<b>x</b>', color: '#f00;' }], trx: [], daily: [], expenses: [], settings: [] } };
  const q = parseBackup(JSON.stringify(bad)).menu[0];
  assert.ok(/^[a-z0-9:-]*$/i.test(q.icon)); assert.ok(/^[a-z]*$/.test(q.color));
  await clearMenu(db);
  assert.equal((await listMenu(db)).length, 0);
});
