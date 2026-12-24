import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Share, StyleSheet } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { listTrx, getDaily, listExpenses, setModal, setCounted, setNote, addExpense, deleteExpense, deleteTrx } from '../db.js';
import { rp, onlyNum, prettyDate, timeStr, dateKey, parseKey } from '../format.js';
import { R, F, T, money, useTheme, useStyles, useSpace, mkUi } from '../theme.js';
import { hap } from '../haptics.js';
import { Icon, IconBtn, Btn, Input, MoneyInput, Field, Step, Empty, ScreenTitle, alert } from '../components.js';

const mk = (C) =>
  StyleSheet.create({
    dateNav: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: R.card, padding: 2, marginBottom: 12 },
    navBtn: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
    dateText: { ...T.headline, color: C.text },
    dateBack: { ...T.footnote, fontFamily: F.b, color: C.mangoDeep, marginTop: 1 },
    hero: { backgroundColor: C.inkBg, borderRadius: R.card, paddingHorizontal: 18, paddingVertical: 16 },
    heroLabel: { ...T.footnote, fontFamily: F.s, color: C.heroLabel },
    heroValue: { color: C.mango, fontSize: 40, lineHeight: 48, ...money },
    heroSub: { ...T.footnote, color: C.heroSub, marginBottom: 12 },
    split: { height: 8, borderRadius: 4, overflow: 'hidden', flexDirection: 'row', marginBottom: 8 },
    dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
    legend: { ...T.footnote, fontFamily: F.s, color: '#E6F3EC' },
    prog: { flexDirection: 'row', marginTop: 12 },
    progSeg: { flex: 1, height: 5, borderRadius: 3, marginRight: 4, backgroundColor: 'rgba(255,255,255,0.18)' },
    progOn: { backgroundColor: '#7BD3A0' },
    progText: { ...T.footnote, color: C.heroSub, marginTop: 6 },
    qtyChip: { minWidth: 40, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 9, backgroundColor: C.mangoSoft, alignItems: 'center', marginRight: 10 },
    qtyChipText: { color: C.mangoDeep, fontSize: 14, ...money },
    amount: { fontSize: 16, color: C.text, ...money },
    calc: { backgroundColor: C.fill, borderRadius: R.input, padding: 14 },
    verdict: { flexDirection: 'row', alignItems: 'center', borderRadius: R.input, padding: 14, marginTop: 4 },
    trxHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 8, paddingHorizontal: 4, minHeight: 44 },
    rowText: { ...T.body, color: C.text },
    // struk (selalu terang supaya gambar yang dibagikan konsisten)
    receipt: { backgroundColor: '#FFFDF7', borderRadius: 6, paddingHorizontal: 20, paddingVertical: 22 },
    rName: { fontFamily: F.x, fontSize: 18, color: '#14201A', textAlign: 'center', letterSpacing: -0.3 },
    rDate: { fontFamily: F.m, fontSize: 12.5, color: '#6B6A60', textAlign: 'center', marginTop: 2 },
    rDash: { color: '#BDB6A4', letterSpacing: 2, marginVertical: 10, fontSize: 12 },
    rRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
    rText: { fontFamily: F.m, fontSize: 13.5, color: '#2A2F2B', flexShrink: 1, paddingRight: 8 },
    rVal: { fontFamily: F.b, fontSize: 13.5, color: '#14201A', fontVariant: ['tabular-nums'] },
    rNetLabel: { fontFamily: F.x, fontSize: 15, color: '#14201A' },
    rNet: { fontFamily: F.x, fontSize: 24, color: '#0F3D2E', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
    rNote: { fontFamily: F.m, fontSize: 12.5, color: '#4A4F4A', marginTop: 8, fontStyle: 'italic' },
    rFoot: { fontFamily: F.m, fontSize: 11, color: '#A29B88', textAlign: 'center', marginTop: 14 },
  });

// Parent memberi `key` = tanggal + epoch, jadi komponen ini di-mount ulang kalau tanggal ganti
// atau data habis di-import. Isian modal/uang laci disimpan lokal dan langsung ditulis ke DB setiap mengetik.
export default function Closing({ db, rev, bump, viewDate, setViewDate, todayKey, bizName, goKasir, subtitle }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const space = useSpace();
  const receiptRef = useRef(null);
  const [trx, setTrx] = useState([]);
  const [exps, setExps] = useState([]);
  const [modalTxt, setModalTxt] = useState('');
  const [countedTxt, setCountedTxt] = useState('');
  const [noteTxt, setNoteTxt] = useState('');
  const [expLabel, setExpLabel] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [showTrx, setShowTrx] = useState(false);
  const inited = useRef(false);

  useEffect(() => {
    let alive = true;
    Promise.all([listTrx(db, viewDate), getDaily(db, viewDate), listExpenses(db, viewDate)])
      .then(([t, d, e]) => {
        if (!alive) return;
        setTrx(t);
        setExps(e);
        if (!inited.current) {
          inited.current = true;
          setModalTxt(d.modal ? String(d.modal) : '');
          setCountedTxt(d.counted != null ? String(d.counted) : '');
          setNoteTxt(d.note || '');
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, viewDate]);

  const omzet = trx.reduce((a, t) => a + t.total, 0);
  const tunai = trx.filter((t) => t.pay === 'Tunai').reduce((a, t) => a + t.total, 0);
  const qris = trx.filter((t) => t.pay === 'QRIS').reduce((a, t) => a + t.total, 0);
  const map = {};
  trx.forEach((t) =>
    t.items.forEach((i) => {
      const o = map[i.name] || { name: i.name, qty: 0, sum: 0 };
      o.qty += i.qty;
      o.sum += i.qty * i.price;
      map[i.name] = o;
    })
  );
  const perItem = Object.values(map).sort((a, b) => b.qty - a.qty);
  const totalQty = perItem.reduce((a, i) => a + i.qty, 0);
  const keluar = exps.reduce((a, e) => a + e.amount, 0);
  const modal = onlyNum(modalTxt);
  const kasLaci = modal + tunai - keluar;
  const counted = countedTxt === '' ? null : onlyNum(countedTxt);
  const selisih = counted == null ? null : counted - kasLaci;
  const bersih = omzet - keluar;
  const isToday = viewDate === todayKey;

  const shift = (days) => {
    const d = parseKey(viewDate);
    d.setDate(d.getDate() + days);
    const k = dateKey(d);
    if (k <= todayKey) setViewDate(k);
  };

  // Simpan langsung setiap kali mengetik, jadi tidak hilang walau pindah tab tanpa menutup keyboard.
  const onModal = (t) => {
    setModalTxt(t);
    setModal(db, viewDate, onlyNum(t)).catch(() => {});
  };
  const onCounted = (t) => {
    setCountedTxt(t);
    setCounted(db, viewDate, t === '' ? null : onlyNum(t)).catch(() => {});
  };

  const onNote = (t) => {
    setNoteTxt(t);
    setNote(db, viewDate, t).catch(() => {});
  };

  const addExp = async () => {
    const amount = onlyNum(expAmt);
    if (!amount) return;
    try {
      await addExpense(db, viewDate, expLabel.trim() || 'Pengeluaran', amount);
      setExpLabel('');
      setExpAmt('');
      hap.success();
      bump();
    } catch (e) {
      alert('Pengeluaran belum tersimpan', String((e && e.message) || e) + '\n\nCoba tambah lagi.', [{ text: 'OK' }], { tone: 'bad' });
    }
  };
  const delExp = (id) => deleteExpense(db, id).then(bump).catch(() => {});
  const delTrx = (id) =>
    alert('Hapus transaksi ini?', 'Transaksi dihapus dari rekap dan tidak bisa dikembalikan.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteTrx(db, id).then(bump).catch(() => {}) },
    ]);

  const shareImage = async () => {
    try {
      const uri = await captureRef(receiptRef, { format: 'png', quality: 1, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) {
        alert('Tidak bisa membagikan', 'Menu bagikan tidak tersedia di perangkat ini. Pakai "Bagikan teks" saja.', [{ text: 'OK' }], { tone: 'warn' });
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Bagikan struk closing' });
    } catch (e) {
      alert('Struk belum bisa dibagikan', String((e && e.message) || e) + '\n\nCoba "Bagikan teks".', [{ text: 'OK' }], { tone: 'bad' });
    }
  };

  const share = async () => {
    const L = [];
    L.push('CLOSING ' + String(bizName || '').toUpperCase());
    L.push(prettyDate(viewDate));
    L.push('');
    L.push('Transaksi        : ' + trx.length);
    L.push('Item terjual     : ' + totalQty);
    if (perItem.length) {
      L.push('');
      L.push('Rincian item:');
      perItem.forEach((i) => L.push('- ' + i.name + ' x' + i.qty + ' = ' + rp(i.sum)));
    }
    L.push('');
    L.push('Omzet            : ' + rp(omzet));
    L.push('  Tunai          : ' + rp(tunai));
    L.push('  QRIS           : ' + rp(qris));
    L.push('Modal awal       : ' + rp(modal));
    L.push('Pengeluaran      : ' + rp(keluar));
    exps.forEach((e) => L.push('  - ' + e.label + ': ' + rp(e.amount)));
    L.push('Kas seharusnya   : ' + rp(kasLaci));
    if (counted != null) {
      L.push('Uang di laci     : ' + rp(counted));
      L.push('Selisih          : ' + (selisih === 0 ? 'pas' : (selisih > 0 ? 'lebih ' : 'kurang ') + rp(Math.abs(selisih))));
    }
    L.push('Pendapatan bersih: ' + rp(bersih));
    if (noteTxt.trim()) L.push('Catatan          : ' + noteTxt.trim());
    try {
      await Share.share({ message: L.join('\n') });
    } catch (_e) {
      // pengguna menutup menu bagikan
    }
  };

  const steps = [trx.length > 0, modal > 0, counted != null];
  const stepsDone = steps.filter(Boolean).length;
  const dash = '- '.repeat(60);

  return (
    <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: space }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <ScreenTitle title="Closing" subtitle={subtitle} />
      <View style={s.dateNav}>
        <TouchableOpacity style={s.navBtn} onPress={() => shift(-1)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel="Hari sebelumnya">
          <Icon name="chevron-back" size={22} color={C.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={s.dateText}>{prettyDate(viewDate)}</Text>
          {!isToday && (
            <TouchableOpacity onPress={() => setViewDate(todayKey)} hitSlop={{ top: 10, bottom: 10, left: 14, right: 14 }}>
              <Text style={s.dateBack}>Kembali ke hari ini</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={[s.navBtn, isToday && { opacity: 0.25 }]} onPress={() => shift(1)} disabled={isToday} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel="Hari berikutnya">
          <Icon name="chevron-forward" size={22} color={C.ink} />
        </TouchableOpacity>
      </View>

      <View style={s.hero}>
        <Text style={s.heroLabel}>Omzet</Text>
        <Text style={s.heroValue}>{rp(omzet)}</Text>
        <Text style={s.heroSub}>
          {trx.length} transaksi, {totalQty} item terjual
        </Text>
        <View style={s.split}>
          {omzet > 0 ? (
            <>
              {tunai > 0 && <View style={{ flex: tunai, backgroundColor: C.mango }} />}
              {qris > 0 && <View style={{ flex: qris, backgroundColor: '#7BD3A0' }} />}
            </>
          ) : (
            <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.15)' }} />
          )}
        </View>
        <View style={ui.row}>
          <View style={[s.dot, { backgroundColor: C.mango }]} />
          <Text style={s.legend}>Tunai {rp(tunai)}</Text>
          <View style={[s.dot, { backgroundColor: '#7BD3A0', marginLeft: 16 }]} />
          <Text style={s.legend}>QRIS {rp(qris)}</Text>
        </View>
        <View style={s.prog} accessibilityLabel={'Progres closing ' + stepsDone + ' dari 3'}>
          {steps.map((on, i) => (
            <View key={i} style={[s.progSeg, on && s.progOn]} />
          ))}
        </View>
        <Text style={s.progText}>{stepsDone === 3 ? 'Closing lengkap' : 'Progres closing: ' + stepsDone + ' dari 3 (penjualan, modal, uang laci)'}</Text>
      </View>

      <Step n={1} title="Cek penjualan" hint="Barang yang terjual hari ini" done={trx.length > 0} />
      <View style={ui.card}>
        {perItem.length === 0 ? (
          <Empty
            icon="cart-outline"
            title="Belum ada penjualan"
            text={isToday ? 'Catat penjualan di tab Kasir, nanti rinciannya muncul di sini.' : 'Tidak ada transaksi di tanggal ini.'}
            action={isToday && goKasir ? <Btn title="Buka kasir" kind="outline" icon="cart-outline" onPress={goKasir} /> : null}
          />
        ) : (
          perItem.map((i, idx) => (
            <View key={i.name}>
              {idx > 0 && <View style={ui.divider} />}
              <View style={ui.row}>
                <View style={s.qtyChip}>
                  <Text style={s.qtyChipText}>{i.qty}x</Text>
                </View>
                <Text style={[s.rowText, { flex: 1, fontFamily: F.s }]}>{i.name}</Text>
                <Text style={s.amount}>{rp(i.sum)}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Step n={2} title="Catat pengeluaran" hint="Belanja atau biaya yang dibayar dari uang laci" done={exps.length > 0} />
      <View style={ui.card}>
        {exps.map((e, idx) => (
          <View key={e.id}>
            {idx > 0 && <View style={ui.divider} />}
            <View style={ui.row}>
              <Text style={[s.rowText, { flex: 1 }]}>{e.label}</Text>
              <Text style={[s.amount, { marginRight: 10 }]}>{rp(e.amount)}</Text>
              <IconBtn name="close-circle" color={C.muted} label={'Hapus pengeluaran ' + e.label} onPress={() => delExp(e.id)} style={{ marginRight: -8 }} />
            </View>
          </View>
        ))}
        {exps.length > 0 && <View style={[ui.divider, { marginVertical: 12 }]} />}
        <Field label="Untuk apa?">
          <Input placeholder="Contoh: Plastik, es batu, bensin" value={expLabel} onChangeText={setExpLabel} />
        </Field>
        <Field label="Berapa?">
          <MoneyInput value={expAmt} onChange={setExpAmt} placeholder="Contoh: 5.000" />
        </Field>
        <Btn title="Tambah pengeluaran" icon="add" kind="outline" onPress={addExp} disabled={!onlyNum(expAmt)} />
      </View>

      <Step n={3} title="Hitung kas laci" hint="Cocokkan uang tunai di laci dengan catatan" done={counted != null} />
      <View style={ui.card}>
        <Field label="Modal awal" hint="Uang kembalian di laci sebelum mulai jualan">
          <MoneyInput value={modalTxt} onChange={onModal} placeholder="Contoh: 100.000" />
        </Field>
        <View style={s.calc}>
          <View style={ui.row}>
            <Text style={[ui.sub, { flex: 1 }]}>Kas seharusnya</Text>
            <Text style={[s.amount, { fontSize: 24, color: C.ink }]}>{rp(kasLaci)}</Text>
          </View>
          <Text style={[ui.foot, { marginTop: 4 }]}>
            Modal {rp(modal)} + tunai {rp(tunai)} - pengeluaran {rp(keluar)}
          </Text>
        </View>
        <Field label="Uang di laci sekarang" hint="Hitung uang tunai di laci setelah tutup. QRIS tidak dihitung karena masuk rekening." style={{ marginTop: 16 }}>
          <MoneyInput value={countedTxt} onChange={onCounted} placeholder="Contoh: 250.000" />
        </Field>
        <Field label="Catatan closing (opsional)" hint="Tersimpan otomatis dan ikut di rekap yang dibagikan." style={{ marginTop: 4 }}>
          <Input
            placeholder="Contoh: selisih karena kembalian kurang Rp 1.000"
            value={noteTxt}
            onChangeText={onNote}
            multiline
            maxLength={300}
            style={{ minHeight: 68, paddingTop: 12, textAlignVertical: 'top' }}
          />
        </Field>
        {selisih != null && (
          <View style={[s.verdict, { backgroundColor: selisih === 0 ? C.guavaSoft : C.chiliSoft }]}>
            <Icon name={selisih === 0 ? 'checkmark-circle' : 'alert-circle'} size={26} color={selisih === 0 ? C.guava : C.chili} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={[T.headline, { color: selisih === 0 ? C.guava : C.chili }]}>{selisih === 0 ? 'Kas pas' : selisih > 0 ? 'Uang lebih ' + rp(selisih) : 'Uang kurang ' + rp(-selisih)}</Text>
              {selisih !== 0 && <Text style={ui.foot}>Cek lagi transaksi dan pengeluaran yang belum tercatat.</Text>}
            </View>
          </View>
        )}
      </View>

      <Step n={4} title="Hasil closing" hint="Struk ini bisa dibagikan sebagai gambar" done={steps.every(Boolean)} />
      <View ref={receiptRef} collapsable={false} style={s.receipt} testID="receipt">
        <Text style={s.rName}>{bizName}</Text>
        <Text style={s.rDate}>Closing, {prettyDate(viewDate)}</Text>
        <Text style={s.rDash} numberOfLines={1}>
          {dash}
        </Text>
        {perItem.length === 0 ? (
          <Text style={s.rText}>Belum ada penjualan</Text>
        ) : (
          perItem.map((i) => (
            <View key={i.name} style={s.rRow}>
              <Text style={s.rText}>
                {i.qty}x {i.name}
              </Text>
              <Text style={s.rVal}>{rp(i.sum)}</Text>
            </View>
          ))
        )}
        <Text style={s.rDash} numberOfLines={1}>
          {dash}
        </Text>
        <View style={s.rRow}>
          <Text style={s.rText}>Omzet ({trx.length} transaksi)</Text>
          <Text style={s.rVal}>{rp(omzet)}</Text>
        </View>
        <View style={s.rRow}>
          <Text style={s.rText}>   Tunai</Text>
          <Text style={s.rVal}>{rp(tunai)}</Text>
        </View>
        <View style={s.rRow}>
          <Text style={s.rText}>   QRIS</Text>
          <Text style={s.rVal}>{rp(qris)}</Text>
        </View>
        <View style={s.rRow}>
          <Text style={s.rText}>Pengeluaran</Text>
          <Text style={s.rVal}>- {rp(keluar)}</Text>
        </View>
        {exps.map((e) => (
          <View key={e.id} style={s.rRow}>
            <Text style={[s.rText, { color: '#77766B' }]}>   {e.label}</Text>
            <Text style={[s.rVal, { color: '#77766B' }]}>{rp(e.amount)}</Text>
          </View>
        ))}
        <View style={s.rRow}>
          <Text style={s.rText}>Modal awal</Text>
          <Text style={s.rVal}>{rp(modal)}</Text>
        </View>
        <View style={s.rRow}>
          <Text style={s.rText}>Kas seharusnya</Text>
          <Text style={s.rVal}>{rp(kasLaci)}</Text>
        </View>
        {counted != null && (
          <>
            <View style={s.rRow}>
              <Text style={s.rText}>Uang di laci</Text>
              <Text style={s.rVal}>{rp(counted)}</Text>
            </View>
            <View style={s.rRow}>
              <Text style={s.rText}>Selisih</Text>
              <Text style={[s.rVal, { color: selisih === 0 ? '#23894C' : '#D7263D' }]}>{selisih === 0 ? 'pas' : (selisih > 0 ? 'lebih ' : 'kurang ') + rp(Math.abs(selisih))}</Text>
            </View>
          </>
        )}
        <Text style={s.rDash} numberOfLines={1}>
          {dash}
        </Text>
        <View style={[s.rRow, { alignItems: 'center' }]}>
          <Text style={s.rNetLabel}>Pendapatan bersih</Text>
          <Text style={[s.rNet, bersih < 0 && { color: '#D7263D' }]}>{rp(bersih)}</Text>
        </View>
        {!!noteTxt.trim() && <Text style={s.rNote}>Catatan: {noteTxt.trim()}</Text>}
        <Text style={s.rFoot}>Dibuat dengan Kasir Closing</Text>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <Btn title="Bagikan struk" icon="image-outline" onPress={shareImage} style={{ flex: 1, marginRight: 8 }} />
        <Btn title="Bagikan teks" icon="share-social-outline" kind="soft" onPress={share} style={{ flex: 1 }} />
      </View>

      <TouchableOpacity style={s.trxHead} onPress={() => setShowTrx((v) => !v)} activeOpacity={0.7} accessibilityRole="button">
        <Text style={ui.title}>Daftar transaksi ({trx.length})</Text>
        <Icon name={showTrx ? 'chevron-up' : 'chevron-down'} size={22} color={C.muted} />
      </TouchableOpacity>
      {showTrx && (
        <View style={ui.card}>
          {trx.length === 0 && <Text style={[ui.sub, { textAlign: 'center', paddingVertical: 8 }]}>Belum ada transaksi.</Text>}
          {trx.map((t, idx) => (
            <View key={t.id}>
              {idx > 0 && <View style={ui.divider} />}
              <View style={ui.row}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[ui.title, { fontSize: 14.5 }]}>
                    {timeStr(t.ts)}  {t.pay}
                  </Text>
                  <Text style={ui.foot}>{t.items.map((i) => i.name + ' x' + i.qty).join(', ')}</Text>
                </View>
                <Text style={[s.amount, { marginRight: 10 }]}>{rp(t.total)}</Text>
                <IconBtn name="trash-outline" color={C.chili} size={20} label="Hapus transaksi" onPress={() => delTrx(t.id)} style={{ marginRight: -8 }} />
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
