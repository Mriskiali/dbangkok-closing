import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, Share, StyleSheet } from 'react-native';
import { listTrx, getDaily, listExpenses, setModal, setCounted, addExpense, deleteExpense, deleteTrx } from '../db.js';
import { rp, onlyNum, prettyDate, timeStr, dateKey, parseKey } from '../format.js';
import { C, ui, Btn } from '../theme.js';

// Parent memberi `key` = tanggal + epoch, jadi komponen ini di-mount ulang kalau tanggal ganti
// atau data habis di-import. Isian modal/uang laci disimpan lokal dan langsung ditulis ke DB setiap kali mengetik.
export default function Closing({ db, rev, bump, viewDate, setViewDate, todayKey, bizName }) {
  const [trx, setTrx] = useState([]);
  const [exps, setExps] = useState([]);
  const [modalTxt, setModalTxt] = useState('');
  const [countedTxt, setCountedTxt] = useState('');
  const [expLabel, setExpLabel] = useState('');
  const [expAmt, setExpAmt] = useState('');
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

  const shift = (days) => {
    const d = parseKey(viewDate);
    d.setDate(d.getDate() + days);
    const k = dateKey(d);
    if (k <= todayKey) setViewDate(k);
  };

  // Simpan langsung setiap kali mengetik, jadi tidak hilang walau pindah tab tanpa menutup keyboard.
  const onModal = (v) => {
    const t = v.replace(/[^0-9]/g, '');
    setModalTxt(t);
    setModal(db, viewDate, onlyNum(t)).catch(() => {});
  };
  const onCounted = (v) => {
    const t = v.replace(/[^0-9]/g, '');
    setCountedTxt(t);
    setCounted(db, viewDate, t === '' ? null : onlyNum(t)).catch(() => {});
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
      Alert.alert('Gagal menyimpan', String((e && e.message) || e));
    }
  };

  const delExp = (id) => deleteExpense(db, id).then(bump).catch(() => {});

  const delTrx = (id) =>
    Alert.alert('Hapus transaksi?', 'Transaksi ini dihapus dari rekap dan tidak bisa dikembalikan.', [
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
    try {
      await Share.share({ message: L.join('\n') });
    } catch (e) {}
  };

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <View style={s.dateNav}>
        <TouchableOpacity style={s.navBtn} onPress={() => shift(-1)}>
          <Text style={s.navText}>◀</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => setViewDate(todayKey)}>
          <Text style={s.dateText}>{prettyDate(viewDate)}</Text>
          {viewDate !== todayKey && <Text style={s.dateHint}>ketuk untuk kembali ke hari ini</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, viewDate >= todayKey && { opacity: 0.25 }]} onPress={() => shift(1)}>
          <Text style={s.navText}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={s.big}>
        <Text style={s.bigLabel}>OMZET</Text>
        <Text style={s.bigValue}>{rp(omzet)}</Text>
        <Text style={s.bigSub}>
          {trx.length} transaksi • {totalQty} item
        </Text>
      </View>

      <View style={ui.row}>
        <View style={[s.mini, { marginRight: 6 }]}>
          <Text style={s.miniLabel}>Tunai</Text>
          <Text style={s.miniValue}>{rp(tunai)}</Text>
        </View>
        <View style={[s.mini, { marginLeft: 6 }]}>
          <Text style={s.miniLabel}>QRIS</Text>
          <Text style={s.miniValue}>{rp(qris)}</Text>
        </View>
      </View>

      <Text style={ui.section}>Rincian item</Text>
      <View style={ui.card}>
        {perItem.length === 0 && <Text style={ui.empty}>Belum ada penjualan.</Text>}
        {perItem.map((i) => (
          <View key={i.name} style={ui.lineRow}>
            <Text style={{ flex: 1, fontSize: 15, color: C.text }}>
              {i.name} <Text style={{ color: C.muted }}>x{i.qty}</Text>
            </Text>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{rp(i.sum)}</Text>
          </View>
        ))}
      </View>

      <Text style={ui.section}>Pengeluaran</Text>
      <View style={ui.card}>
        {exps.length === 0 && <Text style={ui.empty}>Belum ada pengeluaran.</Text>}
        {exps.map((e) => (
          <View key={e.id} style={ui.lineRow}>
            <Text style={{ flex: 1, fontSize: 15, color: C.text }}>{e.label}</Text>
            <Text style={{ fontSize: 15, fontWeight: '700', marginRight: 12, color: C.text }}>{rp(e.amount)}</Text>
            <TouchableOpacity onPress={() => delExp(e.id)}>
              <Text style={{ color: C.danger, fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        <View style={ui.divider} />
        <View style={ui.row}>
          <TextInput style={[ui.input, { flex: 1 }]} placeholder="Keterangan" value={expLabel} onChangeText={setExpLabel} />
          <TextInput
            style={[ui.input, { width: 110, marginLeft: 8, textAlign: 'right' }]}
            placeholder="Rp"
            keyboardType="numeric"
            value={expAmt}
            onChangeText={(v) => setExpAmt(v.replace(/[^0-9]/g, ''))}
          />
        </View>
        <Btn title="+ Tambah pengeluaran" kind="ghost" onPress={addExp} disabled={!onlyNum(expAmt)} style={{ marginTop: 10 }} />
      </View>

      <Text style={ui.section}>Kas laci</Text>
      <View style={ui.card}>
        <View style={s.inputRow}>
          <Text style={s.inputLabel}>Modal awal</Text>
          <TextInput
            style={s.input}
            keyboardType="numeric"
            placeholder="0"
            value={modalTxt}
            onChangeText={onModal}
          />
        </View>
        <View style={ui.lineRow}>
          <Text style={{ flex: 1, fontSize: 15, color: C.text }}>Kas seharusnya</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.text }}>{rp(kasLaci)}</Text>
        </View>
        <View style={ui.divider} />
        <View style={s.inputRow}>
          <Text style={s.inputLabel}>Uang di laci (hitung)</Text>
          <TextInput
            style={s.input}
            keyboardType="numeric"
            placeholder="belum dihitung"
            value={countedTxt}
            onChangeText={onCounted}
          />
        </View>
        {selisih != null && (
          <View style={[s.selisih, { backgroundColor: selisih === 0 ? '#D3F9D8' : C.dangerSoft }]}>
            <Text style={{ fontWeight: '800', color: selisih === 0 ? '#1B5E20' : C.danger }}>
              {selisih === 0 ? 'Kas pas' : selisih > 0 ? 'Lebih ' + rp(selisih) : 'Kurang ' + rp(-selisih)}
            </Text>
          </View>
        )}
        <View style={ui.divider} />
        <View style={ui.lineRow}>
          <Text style={{ flex: 1, fontSize: 15, color: C.text }}>Pendapatan bersih</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: bersih >= 0 ? C.ok : C.danger }}>{rp(bersih)}</Text>
        </View>
        <Text style={ui.note}>
          Kas seharusnya = modal awal + penjualan tunai − pengeluaran (pengeluaran dianggap dibayar dari kas). QRIS tidak dihitung karena masuk rekening. Pendapatan bersih = omzet − pengeluaran.
        </Text>
      </View>

      <Btn title="Bagikan rekap closing" onPress={share} style={{ marginTop: 14 }} />

      <Text style={ui.section}>Daftar transaksi</Text>
      <View style={ui.card}>
        {trx.length === 0 && <Text style={ui.empty}>Belum ada transaksi.</Text>}
        {trx.map((t, idx) => (
          <View key={t.id} style={s.trxRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.text }}>
                #{idx + 1} • {timeStr(t.ts)} • {t.pay}
              </Text>
              <Text style={{ fontSize: 13, color: C.muted }}>{t.items.map((i) => i.name + ' x' + i.qty).join(', ')}</Text>
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', marginRight: 10, color: C.text }}>{rp(t.total)}</Text>
            <TouchableOpacity onPress={() => delTrx(t.id)}>
              <Text style={{ color: C.danger, fontSize: 13 }}>Hapus</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  dateNav: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 8, marginBottom: 12 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 18, color: C.primary },
  dateText: { textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.text },
  dateHint: { textAlign: 'center', fontSize: 11, color: '#9CA3AF' },
  big: { backgroundColor: C.primary, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 12 },
  bigLabel: { color: '#C3F0CC', fontWeight: '800', letterSpacing: 1 },
  bigValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginVertical: 4 },
  bigSub: { color: '#E3F4E7' },
  mini: { flex: 1, backgroundColor: C.card, borderRadius: 12, padding: 12 },
  miniLabel: { color: C.muted, fontSize: 13 },
  miniValue: { fontSize: 17, fontWeight: '800', marginTop: 2, color: C.text },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  inputLabel: { flex: 1, fontSize: 15, color: C.text },
  input: { width: 150, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, textAlign: 'right', fontSize: 15, backgroundColor: '#fff', color: C.text },
  selisih: { borderRadius: 8, padding: 10, alignItems: 'center', marginTop: 4 },
  trxRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
});
