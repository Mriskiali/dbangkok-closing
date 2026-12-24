import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { setSetting, countTrx, importAll, parseBackup, wipeTransactions, DEFAULT_BUSINESS_NAME } from '../db.js';
import { exportBackup, exportTransactionsCsv, pickBackupFile } from '../backup.js';
import { prettyDate, dateKey, timeStr, minToHHMM } from '../format.js';
import { F, T, R, useTheme, useStyles, useSpace, mkUi } from '../theme.js';
import { hap, setHaptics } from '../haptics.js';
import { Icon, Input, Field, SectionTitle, Group, ListRow, Toggle, Seg, TimeSheet, ScreenTitle, alert } from '../components.js';

const errMsg = (e) => String((e && e.message) || e);
const fail = (e) => alert('Belum berhasil', errMsg(e), [{ text: 'OK' }], { tone: 'bad' });

export default function Pengaturan({ db, settings, rev, bump, dataChanged, dayStartMin, subtitle }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const space = useSpace();
  const put = (key, val) => setSetting(db, key, val).then(bump).catch(fail);
  const [biz, setBiz] = useState(settings.business_name || DEFAULT_BUSINESS_NAME);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    countTrx(db).then((v) => alive && setN(v)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev]);

  const saveStart = (min) => {
    setTimeOpen(false);
    setSetting(db, 'day_start_min', min).then(bump).catch(fail);
  };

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
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const c = await exportBackup(db);
      bump();
      alert('Backup dibuat', c.trx + ' transaksi dan ' + c.menu + ' menu masuk ke file backup. Simpan file-nya di tempat aman, misalnya Google Drive atau kirim ke WhatsApp sendiri.', [{ text: 'OK' }], { tone: 'good' });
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
          alert(
            'Import selesai',
            r.trx + ' transaksi baru ditambahkan' + (r.trxSkipped ? ', ' + r.trxSkipped + ' dilewati karena sudah ada' : '') + '. Menu baru: ' + r.menu + '. Pengeluaran baru: ' + r.expenses + '.',
            [{ text: 'OK' }],
            { tone: 'good' }
          );
        });
      alert(
        'Import backup ini?',
        info,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Gabung', onPress: () => go('merge') },
          { text: 'Timpa semua', style: 'destructive', onPress: () => go('replace') },
        ],
        { icon: 'cloud-download-outline', tone: 'info' }
      );
    });

  const doWipe = () =>
    alert(
      'Hapus semua transaksi?',
      n + ' transaksi beserta kas harian dan pengeluaran dihapus permanen. Menu dan pengaturan tetap ada. Sebaiknya export backup dulu.',
      [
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
      ],
      { tone: 'bad' }
    );

  let lastText = null;
  if (settings.last_backup) {
    const d = new Date(settings.last_backup);
    if (!isNaN(d.getTime())) lastText = prettyDate(dateKey(d)) + ', ' + timeStr(d.getTime());
  }

  return (
    <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: space }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <ScreenTitle title="Setelan" subtitle={subtitle} />
      <View style={ui.card}>
        <Field label="Nama usaha" hint="Tampil di bagian atas aplikasi dan di rekap closing. Contoh: Kedai Buah Segar Bu Ani" style={{ marginBottom: 0 }}>
          <Input value={biz} onChangeText={onBiz} onBlur={restoreBiz} placeholder="Contoh: Kedai Buah Segar" />
        </Field>
      </View>

      <SectionTitle title="Tampilan dan rasa" />
      <View style={ui.card}>
        <Text style={s.cardLabel}>Warna aplikasi</Text>
        <Seg
          options={[
            { key: 'auto', label: 'Otomatis', icon: 'phone-portrait-outline' },
            { key: 'light', label: 'Terang', icon: 'sunny-outline' },
            { key: 'dark', label: 'Gelap', icon: 'moon-outline' },
          ]}
          value={settings.theme || 'auto'}
          onChange={(v) => put('theme', v)}
        />
        <Text style={[ui.foot, { marginTop: 8 }]}>Otomatis mengikuti mode gelap di HP.</Text>
      </View>
      <Group style={{ marginTop: 10 }} inset={60}>
        <ListRow icon="sparkles-outline" tone="mango" title="Efek kaca" sub="Bilah tab tembus pandang. Matikan kalau HP terasa berat." right={<Toggle label="Efek kaca" value={settings.glass !== '0'} onChange={(v) => put('glass', v ? '1' : '0')} />} />
        <ListRow
          icon="pulse-outline"
          tone="green"
          title="Getar halus"
          sub="Getaran kecil saat menekan tombol dan menyimpan"
          right={
            <Toggle
              label="Getar halus"
              value={settings.haptics !== '0'}
              onChange={(v) => {
                setHaptics(v);
                if (v) hap.tap();
                put('haptics', v ? '1' : '0');
              }}
            />
          }
        />
        <ListRow icon="keypad-outline" title="Keypad angka sendiri" sub="Input uang diterima di kasir pakai keypad bawaan aplikasi. Matikan untuk memakai keyboard HP." right={<Toggle label="Keypad angka sendiri" value={settings.pay_input !== 'keyboard'} onChange={(v) => put('pay_input', v ? 'keypad' : 'keyboard')} />} />
      </Group>

      <SectionTitle title="Pergantian hari" hint="Kalau jualan sampai lewat tengah malam, atur jam ganti hari supaya penjualan jam 00:30 masuk ke hari yang sama." />
      <Group>
        <ListRow icon="moon-outline" title="Hari baru dimulai jam" value={minToHHMM(dayStartMin)} onPress={() => setTimeOpen(true)} />
      </Group>
      <TimeSheet visible={timeOpen} valueMin={dayStartMin} onSave={saveStart} onClose={() => setTimeOpen(false)} />

      <SectionTitle title="Data dan backup" hint="Semua data tersimpan di HP ini dan jalan tanpa internet." />
      <View style={[s.status, { backgroundColor: lastText ? C.guavaSoft : C.mangoSoft }]}>
        <Icon name={lastText ? 'shield-checkmark' : 'alert-circle'} size={24} color={lastText ? C.guava : C.mangoDeep} style={{ marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={[T.callout, { fontFamily: F.b, color: C.text }]}>{n} transaksi tersimpan di HP</Text>
          <Text style={ui.foot}>
            {lastText ? 'Terakhir di-export ' + lastText : 'Belum pernah di-backup. Kalau HP hilang atau di-reset, data ikut hilang.'}
          </Text>
        </View>
      </View>
      <Group style={{ marginTop: 10 }} inset={56}>
        <ListRow icon="cloud-upload-outline" title="Export backup" sub="Simpan semua data ke satu file (JSON)" onPress={doExport} disabled={busy} />
        <ListRow icon="cloud-download-outline" title="Import backup" sub="Pulihkan atau gabungkan data dari file backup" onPress={doImport} disabled={busy} />
        <ListRow icon="document-text-outline" title="Export transaksi (CSV)" sub="Untuk dibuka di Excel atau Google Sheets" onPress={doCsv} disabled={busy} />
      </Group>

      <SectionTitle title="Hapus data" />
      <Group>
        <ListRow icon="trash-outline" tone="red" title="Hapus semua transaksi" sub="Menu dan nama usaha tidak ikut terhapus" onPress={doWipe} disabled={busy} />
      </Group>

      <Text style={[ui.sub, { textAlign: 'center', marginTop: 22 }]}>Kasir Closing v2.1, database SQLite di HP</Text>
    </ScrollView>
  );
}

const mk = (C) =>
  StyleSheet.create({
    status: { flexDirection: 'row', alignItems: 'center', borderRadius: R.card, padding: 14 },
    cardLabel: { ...T.callout, fontFamily: F.s, color: C.text, marginBottom: 10 },
  });
