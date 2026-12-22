import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { addTrx, deleteTrx, dayStats } from '../db.js';
import { rp, onlyNum } from '../format.js';
import { C, R, ui, money } from '../theme.js';
import { Icon, Btn, MoneyInput, Avatar, Empty, Seg, alert } from '../components.js';

const BILLS = [10000, 20000, 50000, 100000];
const PAY = [
  { key: 'Tunai', label: 'Tunai', icon: 'cash-outline' },
  { key: 'QRIS', label: 'QRIS', icon: 'qr-code-outline' },
];

export default function Kasir({ db, menu, rev, bump, todayKey, dayStartMin = 0, goMenu }) {
  const { width } = useWindowDimensions();
  const [cart, setCart] = useState({});
  const [pay, setPay] = useState('Tunai');
  const [recv, setRecv] = useState('');
  const [stats, setStats] = useState({ n: 0, omzet: 0 });
  const [flash, setFlash] = useState(null); // { text, id }
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    dayStats(db, todayKey).then((x) => alive && setStats(x)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, todayKey]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(t);
  }, [flash]);

  const items = menu.filter((m) => cart[m.id] > 0).map((m) => ({ name: m.name, price: m.price, qty: cart[m.id] }));
  const total = items.reduce((a, i) => a + i.price * i.qty, 0);
  const qty = items.reduce((a, i) => a + i.qty, 0);
  const recvNum = onlyNum(recv);
  const kurang = pay === 'Tunai' && recv !== '' && recvNum < total;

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
      const id = await addTrx(db, { items, pay, received, dayStartMin });
      reset();
      setFlash({ id, text: pay === 'Tunai' && received > total ? 'Tersimpan. Kembalian ' + rp(received - total) : 'Transaksi tersimpan' });
      bump();
    } catch (e) {
      alert('Transaksi belum tersimpan', String((e && e.message) || e) + '\n\nCoba simpan lagi.', [{ text: 'OK' }], { tone: 'bad' });
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    const f = flash;
    if (!f) return;
    setFlash(null);
    try {
      await deleteTrx(db, f.id);
      bump();
    } catch (e) {
      alert('Belum bisa dibatalkan', String((e && e.message) || e) + '\n\nHapus lewat tab Closing, Daftar transaksi.', [{ text: 'OK' }], { tone: 'bad' });
    }
  };

  const gap = 10;
  const tileW = Math.floor((width - 12 * 2 - gap) / 2);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.strip}>
        <View>
          <Text style={s.stripLabel}>Penjualan hari ini</Text>
          <Text style={s.stripValue}>{rp(stats.omzet)}</Text>
        </View>
        <View style={s.stripPill}>
          <Icon name="receipt-outline" size={16} color={C.ink} style={{ marginRight: 6 }} />
          <Text style={s.stripPillText}>{stats.n} transaksi</Text>
        </View>
      </View>

      {!!flash && (
        <View style={s.toast}>
          <Icon name="checkmark-circle" size={22} color={C.mango} style={{ marginRight: 8 }} />
          <Text style={[s.toastText, { flex: 1 }]}>{flash.text}</Text>
          <TouchableOpacity onPress={undo} accessibilityRole="button" style={s.undo}>
            <Text style={s.undoText}>Batalkan</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: 16 }]} keyboardShouldPersistTaps="handled">
        {menu.length === 0 ? (
          <Empty
            icon="restaurant-outline"
            title="Menu masih kosong"
            text="Tambahkan menu dulu, misalnya nama dagangan dan harganya, lalu mulai jualan."
            action={<Btn title="Tambah menu" icon="add" onPress={goMenu} />}
          />
        ) : (
          <View style={[s.grid, { gap }]}>
            {menu.map((m) => {
              const q = cart[m.id] || 0;
              return (
                <TouchableOpacity key={m.id} activeOpacity={0.85} onPress={() => change(m.id, 1)} style={[s.tile, { width: tileW }, q > 0 && s.tileOn]}>
                  <Avatar name={m.name} size={38} bg={q > 0 ? '#fff' : undefined} />
                  {q > 0 && (
                    <View style={s.badge}>
                      <Text style={s.badgeText}>{q}</Text>
                    </View>
                  )}
                  <Text style={s.tileName} numberOfLines={2}>
                    {m.name}
                  </Text>
                  <View style={s.tileFoot}>
                    <Text style={s.tilePrice}>{rp(m.price)}</Text>
                    {q > 0 && (
                      <TouchableOpacity onPress={() => change(m.id, -1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={s.minus}>
                        <Icon name="remove" size={20} color={C.ink} />
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {total > 0 ? (
        <View style={s.panel}>
          <View style={[ui.row, { marginBottom: 8 }]}>
            <View style={{ flex: 1 }}>
              <Text style={ui.sub}>{qty} item</Text>
              <Text style={s.total}>{rp(total)}</Text>
            </View>
            <TouchableOpacity onPress={reset} style={s.clear}>
              <Icon name="trash-outline" size={16} color={C.muted} style={{ marginRight: 4 }} />
              <Text style={{ color: C.muted, fontWeight: '700' }}>Kosongkan</Text>
            </TouchableOpacity>
          </View>

          <Seg options={PAY} value={pay} onChange={setPay} />

          {pay === 'Tunai' && (
            <View style={{ marginTop: 12 }}>
              <Text style={s.label}>Uang diterima</Text>
              <MoneyInput value={recv} onChange={setRecv} placeholder="Contoh: 50.000" large />
              <View style={s.chips}>
                <TouchableOpacity style={s.chip} onPress={() => setRecv(String(total))}>
                  <Text style={s.chipText}>Uang pas</Text>
                </TouchableOpacity>
                {BILLS.filter((v) => v >= total).slice(0, 3).map((v) => (
                  <TouchableOpacity key={v} style={s.chip} onPress={() => setRecv(String(v))}>
                    <Text style={s.chipText}>{rp(v)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {recv === '' ? (
                <Text style={ui.sub}>Kosongkan kalau uang pas.</Text>
              ) : kurang ? (
                <View style={[s.result, { backgroundColor: C.chiliSoft }]}>
                  <Text style={[s.resultLabel, { color: C.chili }]}>Uang kurang</Text>
                  <Text style={[s.resultValue, { color: C.chili }]}>{rp(total - recvNum)}</Text>
                </View>
              ) : (
                <View style={[s.result, { backgroundColor: C.guavaSoft }]}>
                  <Text style={[s.resultLabel, { color: C.guava }]}>Kembalian</Text>
                  <Text style={[s.resultValue, { color: C.guava }]}>{rp(recvNum - total)}</Text>
                </View>
              )}
            </View>
          )}

          <Btn title={'Simpan transaksi  ' + rp(total)} icon="checkmark" onPress={save} disabled={kurang || saving} style={{ marginTop: 8 }} />
        </View>
      ) : (
        menu.length > 0 && (
          <View style={s.hint}>
            <Icon name="hand-left-outline" size={18} color={C.muted} style={{ marginRight: 8 }} />
            <Text style={ui.sub}>Ketuk menu untuk menambah ke pesanan</Text>
          </View>
        )
      )}
    </View>
  );
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#CDD1CB' },
  stripLabel: { fontSize: 12, color: C.muted, fontWeight: '600' },
  stripValue: { fontSize: 24, color: C.ink, lineHeight: 28, ...money },
  stripPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.inkSoft, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 11 },
  stripPillText: { color: C.ink, fontWeight: '700', fontSize: 13 },
  toast: { position: 'absolute', top: 62, left: 12, right: 12, zIndex: 10, elevation: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink, borderRadius: 16, paddingVertical: 6, paddingLeft: 14, paddingRight: 6 },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 14.5 },
  undo: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 11, backgroundColor: C.mango, marginLeft: 8 },
  undoText: { color: C.ink, fontWeight: '800', fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { backgroundColor: '#fff', borderRadius: R.card, borderWidth: 2, borderColor: '#fff', padding: 10, minHeight: 112 },
  tileOn: { backgroundColor: C.mangoSoft, borderColor: C.mango },
  badge: { position: 'absolute', top: 8, right: 8, minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 8, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 15, ...money },
  tileName: { fontSize: 15, fontWeight: '700', color: C.text, marginTop: 8, minHeight: 20, letterSpacing: -0.3 },
  tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, minHeight: 36 },
  tilePrice: { fontSize: 18, color: C.ink, ...money },
  minus: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: '#fff', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, borderTopLeftRadius: 20, borderTopRightRadius: 20, elevation: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: -2 } },
  total: { fontSize: 28, color: C.ink, lineHeight: 32, ...money },
  clear: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, minHeight: 44 },
  label: { fontSize: 13.5, fontWeight: '600', color: C.text, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginBottom: 6 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.inkSoft, marginRight: 8, marginBottom: 6 },
  chipText: { color: C.ink, fontWeight: '700', fontSize: 14 },
  result: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  resultLabel: { fontSize: 14, fontWeight: '700' },
  resultValue: { fontSize: 22, ...money },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, backgroundColor: '#fff', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#CDD1CB' },
});
