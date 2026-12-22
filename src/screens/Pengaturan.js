import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { setSetting, countTrx, importAll, parseBackup, wipeTransactions, DEFAULT_BUSINESS_NAME } from '../db.js';
import { exportBackup, exportTransactionsCsv, pickBackupFile } from '../backup.js';
import { prettyDate, dateKey, timeStr } from '../format.js';
import { C, ui } from '../theme.js';
import { Icon, Input, Field, SectionTitle } from '../components.js';

const errMsg = (e) => String((e && e.message) || e);

function Row({ icon, title, sub, onPress, disabled, color = C.ink, last }) {
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} disabled={disabled} style={[s.row, !last && s.rowLine, disabled && { opacity: 0.45 }]}>
      <View style={[s.rowIcon, color === C.chili && { backgroundColor: C.chiliSoft }]}>
        <Icon name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.rowTitle, color === C.chili && { color: C.chili }]}>{title}</Text>
        {!!sub && <Text style={ui.sub}>{sub}</Text>}
      </View>
      <Icon name="chevron-forward" size={18} color={C.faint} />
    </TouchableOpacity>
  );
}

export default function Pengaturan({ db, settings, rev, bump, dataChanged }) {
  const [biz, setBiz] = useState(settings.business_name || DEFAULT_BUSINESS_NAME);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const startHour = Math.min(6, Math.max(0, parseInt(settings.day_start_hour, 10) || 0));
  const onStartHour = (h) => setSetting(db, 'day_start_hour', h).then(bump).catch((e) => Alert.alert('Belum berhasil', errMsg(e)));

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
      Alert.alert('Belum berhasil', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const c = await exportBackup(db);
      bump();
      Alert.alert('Backup dibuat', c.trx + ' transaksi dan ' + c.menu + ' menu masuk ke file backup. Simpan file-nya di tempat aman, misalnya Google Drive atau kirim ke WhatsApp sendiri.');
    });

  const doCsv = () => run(() => exportTransactionsCsv(db));

  const doImport = () =>
    run(async () => {
      const picked = await pickBackupFile();
      if (!picked) return;
      const p = parseBackup(picked.text); // validasi dulu, error tampil sebelum data disentuh
      const info =
        'File: ' + picked.name + '\nIsi: ' + p.trx.length + ' transaksi, ' + p.menu.length + ' menu, ' + p.expenses.length + ' pengeluaran.\n\n' +
        'Gabung: data di HP dipertahankan, hanya yang belum ada yang ditambahkan.\n' +
        'Timpa semua: semua data di HP diganti isi file ini.';
      const go = (mode) =>
        run(async () => {
          const r = await importAll(db, picked.text, mode);
          dataChanged();
          Alert.alert(
            'Import selesai',
            r.trx + ' transaksi baru ditambahkan' + (r.trxSkipped ? ', ' + r.trxSkipped + ' dilewati karena sudah ada' : '') + '. Menu baru: ' + r.menu + '. Pengeluaran baru: ' + r.expenses + '.'
          );
        });
      Alert.alert('Import backup ini?', info, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Gabung', onPress: () => go('merge') },
        { text: 'Timpa semua', style: 'destructive', onPress: () => go('replace') },
      ]);
    });

  const doWipe = () =>
    Alert.alert('Hapus semua transaksi?', n + ' transaksi beserta kas harian dan pengeluaran dihapus permanen. Menu dan pengaturan tetap ada. Sebaiknya export backup dulu.', [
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

  let lastText = null;
  if (settings.last_backup) {
    const d = new Date(settings.last_backup);
    if (!isNaN(d.getTime())) lastText = prettyDate(dateKey(d)) + ', ' + timeStr(d.getTime());
  }

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <View style={ui.card}>
        <Field label="Nama usaha" hint="Tampil di bagian atas aplikasi dan di rekap closing. Contoh: Kedai Buah Segar Bu Ani">
          <Input value={biz} onChangeText={onBiz} onBlur={restoreBiz} placeholder="Contoh: Kedai Buah Segar" />
        </Field>
      </View>

      <SectionTitle title="Pergantian hari" hint="Kalau jualan sampai lewat tengah malam, pilih jam 4 supaya penjualan jam 00:30 masuk ke hari yang sama." />
      <View style={ui.card}>
        <Text style={s.chipLabel}>Hari baru dimulai jam</Text>
        <View style={s.hours}>
          {[0, 1, 2, 3, 4, 5, 6].map((h) => {
            const on = h === startHour;
            return (
              <TouchableOpacity key={h} accessibilityRole="button" style={[s.hourChip, on && s.hourOn]} onPress={() => onStartHour(h)}>
                <Text style={[s.hourText, on && { color: '#fff' }]}>{h === 0 ? '00:00' : '0' + h + ':00'}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <SectionTitle title="Data dan backup" hint="Semua data tersimpan di HP ini dan jalan tanpa internet." />
      <View style={[s.status, lastText ? { backgroundColor: C.guavaSoft } : { backgroundColor: C.mangoSoft }]}>
        <Icon name={lastText ? 'shield-checkmark-outline' : 'alert-circle-outline'} size={26} color={lastText ? C.guava : C.mangoDeep} style={{ marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: C.text }}>{n} transaksi tersimpan di HP</Text>
          <Text style={ui.sub}>
            {lastText ? 'Terakhir di-export ' + lastText : 'Belum pernah di-backup. Kalau HP hilang atau di-reset, data ikut hilang.'}
          </Text>
        </View>
      </View>
      <View style={[ui.card, { padding: 0, marginTop: 10 }]}>
        <Row icon="cloud-upload-outline" title="Export backup" sub="Simpan semua data ke satu file (JSON)" onPress={doExport} disabled={busy} />
        <Row icon="cloud-download-outline" title="Import backup" sub="Pulihkan atau gabungkan data dari file backup" onPress={doImport} disabled={busy} />
        <Row icon="document-text-outline" title="Export transaksi (CSV)" sub="Untuk dibuka di Excel atau Google Sheets" onPress={doCsv} disabled={busy} last />
      </View>

      <SectionTitle title="Hapus data" />
      <View style={[ui.card, { padding: 0 }]}>
        <Row icon="trash-outline" title="Hapus semua transaksi" sub="Menu dan nama usaha tidak ikut terhapus" onPress={doWipe} disabled={busy} color={C.chili} last />
      </View>

      <Text style={[ui.sub, { textAlign: 'center', marginTop: 26 }]}>Kasir Closing v1.3, database SQLite di HP</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  rowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.guavaSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  chipLabel: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 8 },
  hours: { flexDirection: 'row', flexWrap: 'wrap' },
  hourChip: { minHeight: 44, minWidth: 68, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5, borderColor: C.ink, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginRight: 8, marginBottom: 8 },
  hourOn: { backgroundColor: C.ink },
  hourText: { color: C.ink, fontWeight: '800', fontSize: 14 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: C.text },
});
