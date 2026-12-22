import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  initDb, getSettings, setSetting, listMenu, addMenu, updateMenu, deleteMenu,
  addTrx, listTrx, deleteTrx, dayStats, countTrx, getDaily, setModal, setCounted,
  listExpenses, addExpense, deleteExpense, monthReport, exportAll, exportCsv,
  parseBackup, importAll, wipeTransactions,
} from '../src/db.js';
import { onlyNum, rp, csvCell, groupDigits, emojiFor, initialOf } from '../src/format.js';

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
  assert.deepEqual(await getDaily(db, '2026-12-21'), { modal: 0, counted: null });
  await setModal(db, '2026-12-21', 50000);
  await setCounted(db, '2026-12-21', 123000);
  await setModal(db, '2026-12-21', 70000);
  assert.deepEqual(await getDaily(db, '2026-12-21'), { modal: 70000, counted: 123000 });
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
  assert.deepEqual(p.menu, [{ id: 'x', name: 'Es', price: 0, sort: 1 }]);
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

test('format: titik ribuan di kotak uang, emoji menu, huruf awal', () => {
  assert.equal(groupDigits('50000'), '50.000');
  assert.equal(groupDigits('1500000'), '1.500.000');
  assert.equal(groupDigits(''), '');
  assert.equal(groupDigits('999'), '999');
  assert.equal(emojiFor('Mangga Bangkok'), '🥭');
  assert.equal(emojiFor('Jambu Bangkok'), '🍏');
  assert.equal(emojiFor('Jeruk Nipis'), '🍋');
  assert.equal(emojiFor('Jeruk Peras'), '🍊');
  assert.equal(emojiFor('Es Teh'), '🥤');
  assert.equal(emojiFor('Kerupuk'), null);
  assert.equal(emojiFor(''), null);
  assert.equal(initialOf('  kerupuk'), 'K');
  assert.equal(initialOf(''), '?');
});
