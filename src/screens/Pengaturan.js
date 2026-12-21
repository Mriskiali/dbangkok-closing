import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, Alert } from 'react-native';
import { setSetting, countTrx, importAll, parseBackup, wipeTransactions, DEFAULT_BUSINESS_NAME } from '../db.js';
import { exportBackup, exportTransactionsCsv, pickBackupFile } from '../backup.js';
import { prettyDate, dateKey, timeStr } from '../format.js';
import { C, ui, Btn } from '../theme.js';

const errMsg = (e) => String((e && e.message) || e);

export default function Pengaturan({ db, settings, rev, bump, dataChanged }) {
  const [biz, setBiz] = useState(settings.business_name || DEFAULT_BUSINESS_NAME);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    countTrx(db).then((v) => alive && setN(v)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev]);

  // Nama usaha tersimpan langsung setiap kali mengetik (kosong tidak disimpan).
  const onBiz = (v) => {
    setBiz(v);
    const nm = v.trim();
    if (nm && nm !== settings.business_name) setSetting(db, 'business_name', nm).then(bump).catch(() => {});
  };
  const restoreBiz = () => {
    if (!biz.trim()) setBiz(settings.business_name || DEFAULT_BUSINESS_NAME);
  };

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Gagal', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const c = await exportBackup(db);
      bump();
      Alert.alert('Backup dibuat', c.trx + ' transaksi dan ' + c.menu + ' menu masuk ke file backup. Simpan file-nya di tempat aman (Google Drive, WhatsApp ke diri sendiri, dll).');
    });

  const doCsv = () => run(() => exportTransactionsCsv(db));

  const doImport = () =>
    run(async () => {
      const picked = await pickBackupFile();
      if (!picked) return;
      const p = parseBackup(picked.text); // validasi dulu, error tampil sebelum data disentuh
      const info =
        'File: ' + picked.name + '\nIsi: ' + p.trx.length + ' transaksi, ' + p.menu.length + ' menu, ' + p.expenses.length + ' pengeluaran.\n\n' +
        'GABUNG: data di HP dipertahankan, hanya data yang belum ada yang ditambahkan.\n' +
        'TIMPA: semua data di HP diganti isi file ini.';
      const go = (mode) =>
        run(async () => {
          const r = await importAll(db, picked.text, mode);
          dataChanged();
          Alert.alert(
            'Import selesai',
            r.trx + ' transaksi baru ditambahkan' + (r.trxSkipped ? ', ' + r.trxSkipped + ' dilewati (sudah ada)' : '') + '. Menu baru: ' + r.menu + '. Pengeluaran baru: ' + r.expenses + '.'
          );
        });
      Alert.alert('Import backup?', info, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Gabung', onPress: () => go('merge') },
        { text: 'Timpa semua', style: 'destructive', onPress: () => go('replace') },
      ]);
    });

  const doWipe = () =>
    Alert.alert('Hapus semua transaksi?', n + ' transaksi beserta kas harian dan pengeluaran akan dihapus permanen. Menu dan pengaturan tetap. Disarankan export backup dulu.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus semua',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await wipeTransactions(db);
            dataChanged();
          }),
      },
    ]);

  let last = 'Belum pernah export. Data hanya ada di HP ini, kalau HP hilang atau di-reset datanya ikut hilang.';
  if (settings.last_backup) {
    const d = new Date(settings.last_backup);
    if (!isNaN(d.getTime())) last = 'Terakhir export: ' + prettyDate(dateKey(d)) + ', ' + timeStr(d.getTime());
  }

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <Text style={[ui.section, { marginTop: 4 }]}>Usaha</Text>
      <View style={ui.card}>
        <Text style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>Nama usaha (tampil di header dan rekap closing)</Text>
        <TextInput style={ui.input} value={biz} onChangeText={onBiz} onBlur={restoreBiz} placeholder={DEFAULT_BUSINESS_NAME} />
      </View>

      <Text style={ui.section}>Data dan backup</Text>
      <View style={ui.card}>
        <Text style={{ fontSize: 15, color: C.text }}>Tersimpan offline di HP: {n} transaksi</Text>
        <Text style={[ui.note, { marginTop: 4 }]}>{last}</Text>
        <Btn title="Export backup (JSON)" onPress={doExport} disabled={busy} style={{ marginTop: 12 }} />
        <Btn title="Import backup" kind="ghost" onPress={doImport} disabled={busy} style={{ marginTop: 10 }} />
        <Btn title="Export transaksi (CSV untuk Excel)" kind="soft" onPress={doCsv} disabled={busy} style={{ marginTop: 10 }} />
        <Text style={ui.note}>
          Backup JSON dipakai untuk pindah HP atau memulihkan data. CSV hanya untuk dibaca di Excel/Sheets dan tidak bisa di-import lagi. Semua jalan tanpa internet, file dibagikan lewat menu share HP.
        </Text>
      </View>

      <Text style={ui.section}>Zona bahaya</Text>
      <View style={ui.card}>
        <Btn title="Hapus semua transaksi" kind="danger" onPress={doWipe} disabled={busy} />
      </View>

      <Text style={[ui.note, { textAlign: 'center', marginTop: 24 }]}>Kasir Closing v1.1 • database SQLite lokal, tanpa internet</Text>
    </ScrollView>
  );
}
