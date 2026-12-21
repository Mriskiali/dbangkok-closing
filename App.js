import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Share,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'dbangkok_closing_v1';
const ACCENT = '#E8590C';

const DEFAULT_MENU = [
  { id: 'm1', name: 'Thai Tea', price: 10000 },
  { id: 'm2', name: 'Green Tea', price: 10000 },
  { id: 'm3', name: 'Milk Tea', price: 12000 },
  { id: 'm4', name: 'Snack', price: 8000 },
];

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad = (n) => (n < 10 ? '0' + n : '' + n);
const rp = (n) => 'Rp ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dateKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const prettyDate = (k) => {
  const d = parseKey(k);
  return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
};
const timeStr = (ts) => {
  const d = new Date(ts);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
};
const onlyNum = (s) => {
  const n = parseInt(String(s).replace(/[^0-9]/g, ''), 10);
  return isNaN(n) ? 0 : n;
};

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('kasir');
  const [menu, setMenu] = useState(DEFAULT_MENU);
  const [trx, setTrx] = useState([]);
  const [daily, setDaily] = useState({});
  const [cart, setCart] = useState({});
  const [pay, setPay] = useState('Tunai');
  const [viewDate, setViewDate] = useState(dateKey(new Date()));
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');

  // load
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          if (data.menu) setMenu(data.menu);
          if (data.trx) setTrx(data.trx);
          if (data.daily) setDaily(data.daily);
        }
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  // save
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ menu, trx, daily })).catch(() => {});
  }, [menu, trx, daily, loaded]);

  const todayKey = dateKey(new Date());

  // ---------- KASIR ----------
  const cartItems = menu.filter((m) => cart[m.id] > 0);
  const cartTotal = cartItems.reduce((s, m) => s + m.price * cart[m.id], 0);
  const cartQty = cartItems.reduce((s, m) => s + cart[m.id], 0);

  const changeQty = (id, delta) =>
    setCart((c) => {
      const next = Math.max(0, (c[id] || 0) + delta);
      return { ...c, [id]: next };
    });

  const saveTrx = () => {
    if (cartTotal <= 0) return;
    const now = Date.now();
    const t = {
      id: String(now),
      ts: now,
      date: dateKey(new Date(now)),
      items: cartItems.map((m) => ({ id: m.id, name: m.name, price: m.price, qty: cart[m.id] })),
      total: cartTotal,
      pay,
    };
    setTrx((prev) => [...prev, t]);
    setCart({});
  };

  const todayTrx = trx.filter((t) => t.date === todayKey);
  const todayOmzet = todayTrx.reduce((s, t) => s + t.total, 0);

  // ---------- CLOSING ----------
  const dayTrx = trx.filter((t) => t.date === viewDate).sort((a, b) => a.ts - b.ts);
  const omzet = dayTrx.reduce((s, t) => s + t.total, 0);
  const tunai = dayTrx.filter((t) => t.pay === 'Tunai').reduce((s, t) => s + t.total, 0);
  const qris = dayTrx.filter((t) => t.pay === 'QRIS').reduce((s, t) => s + t.total, 0);
  const perItemMap = {};
  dayTrx.forEach((t) =>
    t.items.forEach((i) => {
      const o = perItemMap[i.name] || { name: i.name, qty: 0, sum: 0 };
      o.qty += i.qty;
      o.sum += i.qty * i.price;
      perItemMap[i.name] = o;
    })
  );
  const perItem = Object.values(perItemMap).sort((a, b) => b.qty - a.qty);
  const totalQty = perItem.reduce((s, i) => s + i.qty, 0);
  const d = daily[viewDate] || { modal: 0, keluar: 0 };
  const kasLaci = d.modal + tunai - d.keluar;
  const bersih = omzet - d.keluar;

  const setDay = (field, val) =>
    setDaily((p) => ({
      ...p,
      [viewDate]: { ...(p[viewDate] || { modal: 0, keluar: 0 }), [field]: onlyNum(val) },
    }));

  const shiftDate = (days) => {
    const dt = parseKey(viewDate);
    dt.setDate(dt.getDate() + days);
    const k = dateKey(dt);
    if (k > todayKey) return;
    setViewDate(k);
  };

  const deleteTrx = (id) =>
    Alert.alert('Hapus transaksi?', 'Transaksi ini bakal dihapus dari rekap.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => setTrx((p) => p.filter((t) => t.id !== id)) },
    ]);

  const shareRecap = async () => {
    const lines = [];
    lines.push("CLOSING D'BANGKOK");
    lines.push(prettyDate(viewDate));
    lines.push('');
    lines.push('Jumlah transaksi : ' + dayTrx.length);
    lines.push('Total item terjual: ' + totalQty);
    lines.push('');
    lines.push('Rincian item:');
    perItem.forEach((i) => lines.push('- ' + i.name + ' x' + i.qty + ' = ' + rp(i.sum)));
    lines.push('');
    lines.push('Omzet     : ' + rp(omzet));
    lines.push('  Tunai   : ' + rp(tunai));
    lines.push('  QRIS    : ' + rp(qris));
    lines.push('Modal awal: ' + rp(d.modal));
    lines.push('Pengeluaran: ' + rp(d.keluar));
    lines.push('Kas di laci (seharusnya): ' + rp(kasLaci));
    lines.push('Pendapatan bersih: ' + rp(bersih));
    try {
      await Share.share({ message: lines.join('\n') });
    } catch (e) {}
  };

  // ---------- MENU ----------
  const addMenu = () => {
    const name = newName.trim();
    if (!name) return;
    setMenu((p) => [...p, { id: 'm' + Date.now(), name, price: onlyNum(newPrice) }]);
    setNewName('');
    setNewPrice('');
  };
  const editMenu = (id, field, val) =>
    setMenu((p) => p.map((m) => (m.id === id ? { ...m, [field]: field === 'price' ? onlyNum(val) : val } : m)));
  const deleteMenu = (id) =>
    Alert.alert('Hapus menu?', 'Riwayat penjualan lama tetap aman.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          setMenu((p) => p.filter((m) => m.id !== id));
          setCart((c) => ({ ...c, [id]: 0 }));
        },
      },
    ]);

  // ---------- RENDER ----------
  const renderKasir = () => (
    <View style={{ flex: 1 }}>
      <View style={s.todayBar}>
        <Text style={s.todayText}>Hari ini: {todayTrx.length} transaksi</Text>
        <Text style={s.todayText}>{rp(todayOmzet)}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
        {menu.length === 0 && <Text style={s.empty}>Menu kosong. Tambah dulu di tab Menu.</Text>}
        {menu.map((m) => {
          const q = cart[m.id] || 0;
          return (
            <View key={m.id} style={[s.card, q > 0 && { borderColor: ACCENT }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemName}>{m.name}</Text>
                <Text style={s.itemPrice}>{rp(m.price)}</Text>
              </View>
              <TouchableOpacity style={s.qtyBtn} onPress={() => changeQty(m.id, -1)}>
                <Text style={s.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={s.qtyText}>{q}</Text>
              <TouchableOpacity style={[s.qtyBtn, { backgroundColor: ACCENT }]} onPress={() => changeQty(m.id, 1)}>
                <Text style={[s.qtyBtnText, { color: '#fff' }]}>+</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
      <View style={s.bottomBar}>
        <View style={s.payRow}>
          {['Tunai', 'QRIS'].map((p) => (
            <TouchableOpacity key={p} style={[s.payBtn, pay === p && s.payBtnActive]} onPress={() => setPay(p)}>
              <Text style={[s.payText, pay === p && { color: '#fff' }]}>{p}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={s.clearBtn} onPress={() => setCart({})}>
            <Text style={{ color: '#666' }}>Reset</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[s.saveBtn, cartTotal <= 0 && { backgroundColor: '#ccc' }]}
          onPress={saveTrx}
          disabled={cartTotal <= 0}
        >
          <Text style={s.saveText}>
            Simpan • {cartQty} item • {rp(cartTotal)}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderClosing = () => (
    <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={s.dateNav}>
        <TouchableOpacity style={s.navBtn} onPress={() => shiftDate(-1)}>
          <Text style={s.navText}>◀</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setViewDate(todayKey)} style={{ flex: 1 }}>
          <Text style={s.dateText}>{prettyDate(viewDate)}</Text>
          {viewDate !== todayKey && <Text style={s.dateHint}>ketuk buat balik ke hari ini</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, viewDate >= todayKey && { opacity: 0.3 }]} onPress={() => shiftDate(1)}>
          <Text style={s.navText}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={s.bigCard}>
        <Text style={s.bigLabel}>OMZET</Text>
        <Text style={s.bigValue}>{rp(omzet)}</Text>
        <Text style={s.bigSub}>
          {dayTrx.length} transaksi • {totalQty} item
        </Text>
      </View>

      <View style={s.row2}>
        <View style={[s.miniCard, { marginRight: 6 }]}>
          <Text style={s.miniLabel}>Tunai</Text>
          <Text style={s.miniValue}>{rp(tunai)}</Text>
        </View>
        <View style={[s.miniCard, { marginLeft: 6 }]}>
          <Text style={s.miniLabel}>QRIS</Text>
          <Text style={s.miniValue}>{rp(qris)}</Text>
        </View>
      </View>

      <Text style={s.section}>Rincian Item</Text>
      <View style={s.box}>
        {perItem.length === 0 && <Text style={s.empty}>Belum ada penjualan.</Text>}
        {perItem.map((i) => (
          <View key={i.name} style={s.lineRow}>
            <Text style={{ flex: 1, fontSize: 15 }}>
              {i.name} <Text style={{ color: '#888' }}>x{i.qty}</Text>
            </Text>
            <Text style={{ fontSize: 15, fontWeight: '600' }}>{rp(i.sum)}</Text>
          </View>
        ))}
      </View>

      <Text style={s.section}>Kas</Text>
      <View style={s.box}>
        <View style={s.inputRow}>
          <Text style={s.inputLabel}>Modal awal</Text>
          <TextInput
            style={s.input}
            keyboardType="numeric"
            placeholder="0"
            value={d.modal ? String(d.modal) : ''}
            onChangeText={(v) => setDay('modal', v)}
          />
        </View>
        <View style={s.inputRow}>
          <Text style={s.inputLabel}>Pengeluaran</Text>
          <TextInput
            style={s.input}
            keyboardType="numeric"
            placeholder="0"
            value={d.keluar ? String(d.keluar) : ''}
            onChangeText={(v) => setDay('keluar', v)}
          />
        </View>
        <View style={s.divider} />
        <View style={s.lineRow}>
          <Text style={{ flex: 1, fontSize: 15 }}>Kas di laci (seharusnya)</Text>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>{rp(kasLaci)}</Text>
        </View>
        <View style={s.lineRow}>
          <Text style={{ flex: 1, fontSize: 15 }}>Pendapatan bersih</Text>
          <Text style={{ fontSize: 16, fontWeight: '700', color: bersih >= 0 ? '#2B8A3E' : '#C92A2A' }}>{rp(bersih)}</Text>
        </View>
        <Text style={s.note}>Kas laci = modal awal + tunai − pengeluaran. QRIS nggak dihitung karena masuk rekening.</Text>
      </View>

      <TouchableOpacity style={s.shareBtn} onPress={shareRecap}>
        <Text style={s.saveText}>Bagikan Rekap (WhatsApp dll)</Text>
      </TouchableOpacity>

      <Text style={s.section}>Daftar Transaksi</Text>
      <View style={s.box}>
        {dayTrx.length === 0 && <Text style={s.empty}>Belum ada transaksi.</Text>}
        {dayTrx.map((t, idx) => (
          <View key={t.id} style={s.trxRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '600' }}>
                #{idx + 1} • {timeStr(t.ts)} • {t.pay}
              </Text>
              <Text style={{ fontSize: 13, color: '#666' }}>{t.items.map((i) => i.name + ' x' + i.qty).join(', ')}</Text>
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', marginRight: 8 }}>{rp(t.total)}</Text>
            <TouchableOpacity onPress={() => deleteTrx(t.id)}>
              <Text style={{ color: '#C92A2A', fontSize: 13 }}>Hapus</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderMenu = () => (
    <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.section}>Tambah Menu</Text>
      <View style={s.box}>
        <TextInput style={s.inputFull} placeholder="Nama menu" value={newName} onChangeText={setNewName} />
        <TextInput
          style={s.inputFull}
          placeholder="Harga (angka)"
          keyboardType="numeric"
          value={newPrice}
          onChangeText={setNewPrice}
        />
        <TouchableOpacity style={s.saveBtn} onPress={addMenu}>
          <Text style={s.saveText}>+ Tambah</Text>
        </TouchableOpacity>
      </View>

      <Text style={s.section}>Daftar Menu (ketik langsung buat edit)</Text>
      {menu.map((m) => (
        <View key={m.id} style={s.menuRow}>
          <TextInput style={[s.inputFull, { flex: 1, marginBottom: 0 }]} value={m.name} onChangeText={(v) => editMenu(m.id, 'name', v)} />
          <TextInput
            style={[s.inputFull, { width: 100, marginBottom: 0, marginLeft: 8 }]}
            keyboardType="numeric"
            value={m.price ? String(m.price) : ''}
            placeholder="0"
            onChangeText={(v) => editMenu(m.id, 'price', v)}
          />
          <TouchableOpacity onPress={() => deleteMenu(m.id)} style={{ paddingLeft: 10 }}>
            <Text style={{ color: '#C92A2A', fontSize: 20 }}>✕</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={ACCENT} />
      <View style={s.header}>
        <Text style={s.headerText}>D'Bangkok • Closing</Text>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'kasir' && renderKasir()}
        {tab === 'closing' && renderClosing()}
        {tab === 'menu' && renderMenu()}
      </View>
      <View style={s.tabBar}>
        {[
          ['kasir', 'Kasir'],
          ['closing', 'Closing'],
          ['menu', 'Menu'],
        ].map(([k, label]) => (
          <TouchableOpacity key={k} style={s.tabItem} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && { color: ACCENT, fontWeight: '700' }]}>{label}</Text>
            {tab === k && <View style={s.tabLine} />}
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0 },
  header: { backgroundColor: ACCENT, paddingVertical: 14, paddingHorizontal: 16 },
  headerText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  todayBar: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#FFE8CC', paddingHorizontal: 16, paddingVertical: 8 },
  todayText: { color: '#7C3A00', fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1.5, borderColor: '#eee' },
  itemName: { fontSize: 16, fontWeight: '600' },
  itemPrice: { fontSize: 14, color: '#666', marginTop: 2 },
  qtyBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E9ECEF', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 22, fontWeight: '700', color: '#333' },
  qtyText: { width: 40, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  bottomBar: { backgroundColor: '#fff', padding: 12, borderTopWidth: 1, borderTopColor: '#ddd' },
  payRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  payBtn: { paddingVertical: 8, paddingHorizontal: 20, borderRadius: 20, backgroundColor: '#E9ECEF', marginRight: 8 },
  payBtnActive: { backgroundColor: ACCENT },
  payText: { fontWeight: '600', color: '#333' },
  clearBtn: { marginLeft: 'auto', padding: 8 },
  saveBtn: { backgroundColor: ACCENT, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  shareBtn: { backgroundColor: '#2B8A3E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  dateNav: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 8, marginBottom: 12 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 18, color: ACCENT },
  dateText: { textAlign: 'center', fontSize: 16, fontWeight: '700' },
  dateHint: { textAlign: 'center', fontSize: 11, color: '#999' },
  bigCard: { backgroundColor: ACCENT, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 12 },
  bigLabel: { color: '#FFD8A8', fontWeight: '700', letterSpacing: 1 },
  bigValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginVertical: 4 },
  bigSub: { color: '#FFE8CC' },
  row2: { flexDirection: 'row', marginBottom: 4 },
  miniCard: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  miniLabel: { color: '#777', fontSize: 13 },
  miniValue: { fontSize: 17, fontWeight: '700', marginTop: 2 },
  section: { fontSize: 14, fontWeight: '700', color: '#555', marginTop: 16, marginBottom: 6, marginLeft: 2 },
  box: { backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  inputLabel: { flex: 1, fontSize: 15 },
  input: { width: 140, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, textAlign: 'right', fontSize: 15 },
  inputFull: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, marginBottom: 10, backgroundColor: '#fff' },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 6 },
  note: { fontSize: 12, color: '#888', marginTop: 8 },
  trxRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  menuRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  empty: { textAlign: 'center', color: '#999', paddingVertical: 12 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#ddd' },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { fontSize: 15, color: '#777' },
  tabLine: { position: 'absolute', top: 0, height: 3, width: '50%', backgroundColor: ACCENT },
});
