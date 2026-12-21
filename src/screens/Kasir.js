import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, StyleSheet } from 'react-native';
import { addTrx, dayStats } from '../db.js';
import { rp, onlyNum } from '../format.js';
import { C, ui, Btn } from '../theme.js';

const QUICK = [20000, 50000, 100000];

export default function Kasir({ db, menu, rev, bump, todayKey }) {
  const [cart, setCart] = useState({});
  const [pay, setPay] = useState('Tunai');
  const [recv, setRecv] = useState('');
  const [stats, setStats] = useState({ n: 0, omzet: 0 });
  const [flash, setFlash] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    dayStats(db, todayKey).then((s) => alive && setStats(s)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, todayKey]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(''), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  const items = menu.filter((m) => cart[m.id] > 0).map((m) => ({ name: m.name, price: m.price, qty: cart[m.id] }));
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const qty = items.reduce((s, i) => s + i.qty, 0);
  const recvNum = onlyNum(recv);
  const kurang = pay === 'Tunai' && recv !== '' && recvNum < total;
  const kembali = recvNum - total;

  const change = (id, d) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + d) }));
  const reset = () => {
    setCart({});
    setRecv('');
  };

  const save = async () => {
    if (!total || saving || kurang) return;
    setSaving(true);
    try {
      const received = pay === 'Tunai' && recv !== '' ? recvNum : total;
      await addTrx(db, { items, pay, received });
      reset();
      setFlash(pay === 'Tunai' && received > total ? 'Tersimpan. Kembalian ' + rp(received - total) : 'Transaksi tersimpan');
      bump();
    } catch (e) {
      Alert.alert('Gagal menyimpan', String((e && e.message) || e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.todayBar}>
        <Text style={s.todayText}>Hari ini: {stats.n} transaksi</Text>
        <Text style={s.todayText}>{rp(stats.omzet)}</Text>
      </View>
      {!!flash && (
        <View style={s.flash}>
          <Text style={s.flashText}>{flash}</Text>
        </View>
      )}
      <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
        {menu.length === 0 && <Text style={ui.empty}>Menu masih kosong. Tambah dulu di tab Menu.</Text>}
        {menu.map((m) => {
          const q = cart[m.id] || 0;
          return (
            <View key={m.id} style={[s.item, q > 0 && { borderColor: C.primary }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={s.itemName}>{m.name}</Text>
                <Text style={s.itemPrice}>{rp(m.price)}</Text>
              </View>
              <TouchableOpacity style={s.qtyBtn} onPress={() => change(m.id, -1)}>
                <Text style={s.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={s.qtyText}>{q}</Text>
              <TouchableOpacity style={[s.qtyBtn, { backgroundColor: C.primary }]} onPress={() => change(m.id, 1)}>
                <Text style={[s.qtyBtnText, { color: '#fff' }]}>+</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      <View style={s.bottom}>
        <View style={[ui.row, { marginBottom: 10 }]}>
          {['Tunai', 'QRIS'].map((p) => (
            <TouchableOpacity key={p} style={[s.chip, pay === p && s.chipOn]} onPress={() => setPay(p)}>
              <Text style={[s.chipText, pay === p && { color: '#fff' }]}>{p}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={{ marginLeft: 'auto', padding: 8 }} onPress={reset}>
            <Text style={{ color: C.muted }}>Reset</Text>
          </TouchableOpacity>
        </View>

        {pay === 'Tunai' && total > 0 && (
          <View style={{ marginBottom: 10 }}>
            <View style={ui.row}>
              <TextInput
                style={[ui.input, { flex: 1 }]}
                keyboardType="numeric"
                placeholder="Uang diterima (kosongkan kalau pas)"
                value={recv}
                onChangeText={(v) => setRecv(v.replace(/[^0-9]/g, ''))}
              />
            </View>
            <View style={[ui.row, { marginTop: 8, flexWrap: 'wrap' }]}>
              <TouchableOpacity style={s.quick} onPress={() => setRecv(String(total))}>
                <Text style={s.quickText}>Uang pas</Text>
              </TouchableOpacity>
              {QUICK.filter((v) => v >= total).map((v) => (
                <TouchableOpacity key={v} style={s.quick} onPress={() => setRecv(String(v))}>
                  <Text style={s.quickText}>{rp(v)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {recv !== '' && (
              <Text style={[s.change, kurang && { color: C.danger }]}>
                {kurang ? 'Uang kurang ' + rp(total - recvNum) : 'Kembalian ' + rp(kembali)}
              </Text>
            )}
          </View>
        )}

        <Btn
          title={total > 0 ? 'Simpan  •  ' + qty + ' item  •  ' + rp(total) : 'Pilih menu dulu'}
          onPress={save}
          disabled={total <= 0 || kurang || saving}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  todayBar: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: C.primarySoft, paddingHorizontal: 16, paddingVertical: 8 },
  todayText: { color: C.primaryDark, fontWeight: '600' },
  flash: { backgroundColor: '#D3F9D8', paddingHorizontal: 16, paddingVertical: 8 },
  flashText: { color: '#1B5E20', fontWeight: '700', textAlign: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1.5, borderColor: 'transparent' },
  itemName: { fontSize: 16, fontWeight: '600', color: C.text },
  itemPrice: { fontSize: 14, color: C.muted, marginTop: 2 },
  qtyBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 22, fontWeight: '700', color: C.text },
  qtyText: { width: 40, textAlign: 'center', fontSize: 18, fontWeight: '700', color: C.text },
  bottom: { backgroundColor: '#fff', padding: 12, borderTopWidth: 1, borderTopColor: C.line },
  chip: { paddingVertical: 8, paddingHorizontal: 22, borderRadius: 20, backgroundColor: '#E5E7EB', marginRight: 8 },
  chipOn: { backgroundColor: C.primary },
  chipText: { fontWeight: '700', color: C.text },
  quick: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: C.primary, marginRight: 8, marginBottom: 4 },
  quickText: { color: C.primaryDark, fontWeight: '600', fontSize: 13 },
  change: { marginTop: 6, fontSize: 16, fontWeight: '800', color: C.ok },
});
