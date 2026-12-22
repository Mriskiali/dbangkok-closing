import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Share, StyleSheet } from 'react-native';
import { listTrx, getDaily, listExpenses, setModal, setCounted, setNote, addExpense, deleteExpense, deleteTrx } from '../db.js';
import { rp, onlyNum, prettyDate, timeStr, dateKey, parseKey } from '../format.js';
import { C, ui, money } from '../theme.js';
import { Icon, IconBtn, Btn, Input, MoneyInput, Field, Step, Empty } from '../components.js';

// Parent memberi `key` = tanggal + epoch, jadi komponen ini di-mount ulang kalau tanggal ganti
// atau data habis di-import. Isian modal/uang laci disimpan lokal dan langsung ditulis ke DB setiap mengetik.
export default function Closing({ db, rev, bump, viewDate, setViewDate, todayKey, bizName, goKasir }) {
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
      bump();
    } catch (e) {
      Alert.alert('Pengeluaran belum tersimpan', String((e && e.message) || e) + '\n\nCoba tambah lagi.');
    }
  };
  const delExp = (id) => deleteExpense(db, id).then(bump).catch(() => {});
  const delTrx = (id) =>
    Alert.alert('Hapus transaksi ini?', 'Transaksi dihapus dari rekap dan tidak bisa dikembalikan.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteTrx(db, id).then(bump).catch(() => {}) },
    ]);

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

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <View style={s.dateNav}>
        <TouchableOpacity style={s.navBtn} onPress={() => shift(-1)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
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
        <TouchableOpacity style={[s.navBtn, isToday && { opacity: 0.25 }]} onPress={() => shift(1)} disabled={isToday} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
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
      </View>

      <Step n={1} title="Cek penjualan" hint="Barang yang terjual hari ini" />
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
                <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: C.text }}>{i.name}</Text>
                <Text style={s.amount}>{rp(i.sum)}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Step n={2} title="Catat pengeluaran" hint="Belanja atau biaya yang dibayar dari uang laci" />
      <View style={ui.card}>
        {exps.map((e, idx) => (
          <View key={e.id}>
            {idx > 0 && <View style={ui.divider} />}
            <View style={ui.row}>
              <Text style={{ flex: 1, fontSize: 16, color: C.text }}>{e.label}</Text>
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

      <Step n={3} title="Hitung kas laci" hint="Cocokkan uang tunai di laci dengan catatan" />
      <View style={ui.card}>
        <Field label="Modal awal" hint="Uang kembalian di laci sebelum mulai jualan">
          <MoneyInput value={modalTxt} onChange={onModal} placeholder="Contoh: 100.000" />
        </Field>
        <View style={s.calc}>
          <View style={ui.row}>
            <Text style={{ flex: 1, fontSize: 15, color: C.muted }}>Kas seharusnya</Text>
            <Text style={[s.amount, { fontSize: 22, color: C.ink }]}>{rp(kasLaci)}</Text>
          </View>
          <Text style={[ui.sub, { marginTop: 4 }]}>
            Modal {rp(modal)} + tunai {rp(tunai)} - pengeluaran {rp(keluar)}
          </Text>
        </View>
        <Field label="Uang di laci sekarang" hint="Hitung uang tunai di laci setelah tutup. QRIS tidak dihitung karena masuk rekening." style={{ marginTop: 14 }}>
          <MoneyInput value={countedTxt} onChange={onCounted} placeholder="Contoh: 250.000" />
        </Field>
        <Field label="Catatan closing (opsional)" hint="Tersimpan otomatis dan ikut di rekap yang dibagikan." style={{ marginTop: 14 }}>
          <Input
            placeholder="Contoh: selisih karena kembalian kurang Rp 1.000"
            value={noteTxt}
            onChangeText={onNote}
            multiline
            maxLength={300}
            style={{ minHeight: 64, paddingTop: 12, textAlignVertical: 'top' }}
          />
        </Field>
        {selisih != null && (
          <View style={[s.verdict, { backgroundColor: selisih === 0 ? C.guavaSoft : C.chiliSoft }]}>
            <Icon name={selisih === 0 ? 'checkmark-circle' : 'alert-circle'} size={24} color={selisih === 0 ? C.guava : C.chili} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: selisih === 0 ? C.guava : C.chili }}>
                {selisih === 0 ? 'Kas pas' : selisih > 0 ? 'Uang lebih ' + rp(selisih) : 'Uang kurang ' + rp(-selisih)}
              </Text>
              {selisih !== 0 && <Text style={ui.sub}>Cek lagi transaksi dan pengeluaran yang belum tercatat.</Text>}
            </View>
          </View>
        )}
      </View>

      <View style={[ui.card, { marginTop: 22, backgroundColor: C.paper }]}>
        <Text style={ui.title}>Hasil closing</Text>
        <View style={[ui.lineRow, { marginTop: 6 }]}>
          <Text style={{ flex: 1, fontSize: 15, color: C.muted }}>Omzet</Text>
          <Text style={s.amount}>{rp(omzet)}</Text>
        </View>
        <View style={ui.lineRow}>
          <Text style={{ flex: 1, fontSize: 15, color: C.muted }}>Pengeluaran</Text>
          <Text style={s.amount}>- {rp(keluar)}</Text>
        </View>
        <View style={ui.divider} />
        <View style={ui.lineRow}>
          <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: C.text }}>Pendapatan bersih</Text>
          <Text style={[s.amount, { fontSize: 26, color: bersih >= 0 ? C.guava : C.chili }]}>{rp(bersih)}</Text>
        </View>
        <Btn title="Bagikan rekap closing" icon="share-social-outline" onPress={share} style={{ marginTop: 12 }} />
      </View>

      <TouchableOpacity style={s.trxHead} onPress={() => setShowTrx((v) => !v)} activeOpacity={0.7}>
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
                  <Text style={{ fontSize: 14, fontWeight: '800', color: C.text }}>
                    {timeStr(t.ts)}  {t.pay}
                  </Text>
                  <Text style={ui.sub}>{t.items.map((i) => i.name + ' x' + i.qty).join(', ')}</Text>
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

const s = StyleSheet.create({
  dateNav: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingVertical: 6, paddingHorizontal: 4, marginBottom: 12 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dateText: { fontSize: 16, fontWeight: '800', color: C.text },
  dateBack: { fontSize: 12, fontWeight: '700', color: C.mangoDeep, marginTop: 2 },
  hero: { backgroundColor: C.ink, borderRadius: 20, padding: 18 },
  heroLabel: { color: '#A9D8BF', fontSize: 14, fontWeight: '700' },
  heroValue: { color: C.mango, fontSize: 44, lineHeight: 50, ...money },
  heroSub: { color: '#CFE8DB', fontSize: 14, marginBottom: 14 },
  split: { height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row', marginBottom: 10 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
  legend: { color: '#E6F3EC', fontSize: 13, fontWeight: '600' },
  qtyChip: { minWidth: 40, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: C.mangoSoft, alignItems: 'center', marginRight: 10 },
  qtyChipText: { color: C.mangoDeep, fontSize: 15, ...money },
  amount: { fontSize: 17, color: C.text, ...money },
  calc: { backgroundColor: C.paper, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.line },
  verdict: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 12 },
  trxHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10, paddingHorizontal: 2, minHeight: 48 },
});
