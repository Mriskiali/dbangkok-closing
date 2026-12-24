import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addTrx, deleteTrx, dayStats, countTrx } from '../db.js';
import { rp, onlyNum, groupDigits } from '../format.js';
import { R, F, T, money, useTheme, useStyles, useSpace, mkUi } from '../theme.js';
import { hap } from '../haptics.js';
import { Icon, Btn, Input, MoneyInput, Avatar, Empty, Seg, Press, Sheet, Keypad, ScreenTitle, alert } from '../components.js';

const BILLS = [10000, 20000, 50000, 100000];
const PAY = [
  { key: 'Tunai', label: 'Tunai', icon: 'cash-outline' },
  { key: 'QRIS', label: 'QRIS', icon: 'qr-code-outline' },
];
const WEEK = 7 * 86400000;

const mk = (C) =>
  StyleSheet.create({
    hero: { backgroundColor: C.inkBg, borderRadius: R.card, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center' },
    heroLabel: { ...T.footnote, fontFamily: F.s, color: C.heroLabel },
    heroValue: { fontSize: 32, lineHeight: 38, color: C.mango, ...money },
    pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 16, paddingVertical: 7, paddingHorizontal: 12 },
    pillText: { ...T.footnote, fontFamily: F.s, color: '#fff' },
    banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mangoSoft, borderRadius: R.ctl, padding: 12, marginTop: 10 },
    bannerText: { ...T.subhead, color: C.text, flex: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
    tile: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 2, borderColor: C.card, padding: 12, minHeight: 124 },
    tileOn: { backgroundColor: C.mangoSoft, borderColor: C.mango },
    badge: { position: 'absolute', top: 10, right: 10, minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 8, backgroundColor: C.inkBg, alignItems: 'center', justifyContent: 'center' },
    badgeText: { color: '#fff', fontSize: 15, ...money },
    tileName: { ...T.headline, color: C.text, marginTop: 10, minHeight: 22 },
    tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, minHeight: 38 },
    tilePrice: { fontSize: 19, color: C.ink, ...money },
    minus: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
    payWrap: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center' },
    clearBtn: { width: 52, height: 56, borderRadius: 28, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', marginRight: 8, elevation: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
    payBar: { flex: 1, height: 56, borderRadius: 28, backgroundColor: C.mango, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, elevation: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
    payLeft: { ...T.callout, fontFamily: F.s, color: '#111A15', flex: 1 },
    payTotal: { fontSize: 20, color: '#111A15', ...money, marginRight: 6 },
    toast: { position: 'absolute', left: 16, right: 16, zIndex: 10, elevation: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: C.dark ? '#26332D' : '#17231D', borderRadius: 20, paddingVertical: 7, paddingLeft: 14, paddingRight: 7 },
    toastText: { ...T.callout, fontFamily: F.s, color: '#fff', flex: 1 },
    undo: { minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 14, backgroundColor: C.mango, marginLeft: 8 },
    undoText: { fontFamily: F.b, fontSize: 14, color: '#111A15' },
    // lembar bayar
    sTotalLabel: { ...T.subhead, color: C.muted, textAlign: 'center' },
    sTotal: { fontSize: 40, lineHeight: 48, color: C.ink, textAlign: 'center', ...money },
    lines: { backgroundColor: C.fill, borderRadius: R.input, paddingVertical: 8, paddingHorizontal: 12, marginTop: 10, marginBottom: 12 },
    line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
    lineText: { ...T.subhead, color: C.text },
    recv: { alignItems: 'center', paddingVertical: 10 },
    recvValue: { fontSize: 34, lineHeight: 40, color: C.text, ...money },
    recvEmpty: { fontSize: 22, lineHeight: 40, color: C.faint, fontFamily: F.m, letterSpacing: -0.3 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 6 },
    chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.inkSoft, marginHorizontal: 4, marginBottom: 6 },
    chipText: { ...T.callout, fontFamily: F.b, color: C.ink },
    result: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: R.input, paddingVertical: 10, paddingHorizontal: 14, marginTop: 4, marginBottom: 12 },
    resultLabel: { ...T.callout, fontFamily: F.b },
    resultValue: { fontSize: 22, ...money },
    qris: { alignItems: 'center', paddingVertical: 22 },
    // animasi sukses
    pop: { position: 'absolute', alignSelf: 'center', top: '38%', width: 120, height: 120, borderRadius: 60, backgroundColor: C.guava, alignItems: 'center', justifyContent: 'center', elevation: 20, zIndex: 20 },
  });

const MenuTile = React.memo(function MenuTile({ m, q, tileW, onChange }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  return (
    <Press label={m.name} onPress={() => onChange(m.id, 1)} style={[s.tile, { width: tileW }, q > 0 && s.tileOn]}>
      <Avatar name={m.name} icon={m.icon} color={m.color} size={42} bg={q > 0 ? C.card : undefined} />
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
          <TouchableOpacity onPress={() => onChange(m.id, -1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={s.minus} accessibilityRole="button" accessibilityLabel={'Kurangi ' + m.name}>
            <Icon name="remove" size={20} color={C.ink} />
          </TouchableOpacity>
        )}
      </View>
    </Press>
  );
});

export default function Kasir({ db, menu, rev, bump, todayKey, dayStartMin = 0, goMenu, goSetelan, subtitle, settings = {}, payInput = 'keypad' }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const space = useSpace();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [cart, setCart] = useState({});
  const [sheet, setSheet] = useState(false);
  const [pay, setPay] = useState('Tunai');
  const [recv, setRecv] = useState('');
  const [stats, setStats] = useState({ n: 0, omzet: 0 });
  const [total_trx, setTotalTrx] = useState(0);
  const [flash, setFlash] = useState(null); // { text, id }
  const [saving, setSaving] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));
  const [popOn, setPopOn] = useState(false);

  useEffect(() => {
    let alive = true;
    dayStats(db, todayKey).then((x) => alive && setStats(x)).catch(() => {});
    countTrx(db).then((n) => alive && setTotalTrx(n)).catch(() => {});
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

  const change = useCallback((id, d) => {
    hap.tap();
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + d) }));
  }, []);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = needle ? menu.filter((m) => m.name.toLowerCase().includes(needle)) : menu;
  const reset = () => {
    setCart({});
    setRecv('');
    setPay('Tunai');
  };

  // Keranjang kosong kembali (mis. semua dikurangi sampai 0): lembar bayar ikut tertutup
  const sheetOpen = sheet && total > 0;

  const celebrate = () => {
    setPopOn(true);
    pop.setValue(0);
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 26, bounciness: 10 }),
      Animated.delay(450),
      Animated.timing(pop, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setPopOn(false));
  };

  const save = async () => {
    if (!total || saving || kurang) return;
    setSaving(true);
    try {
      const received = pay === 'Tunai' && recv !== '' ? recvNum : total;
      const id = await addTrx(db, { items, pay, received, dayStartMin });
      setSheet(false);
      reset();
      hap.success();
      celebrate();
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
      hap.warn();
      bump();
    } catch (e) {
      alert('Belum bisa dibatalkan', String((e && e.message) || e) + '\n\nHapus lewat tab Closing, Daftar transaksi.', [{ text: 'OK' }], { tone: 'bad' });
    }
  };

  // Pengingat backup: sudah banyak transaksi tapi belum pernah/lama tidak di-backup
  const [nowMs] = useState(() => Date.now());
  let staleDays = null;
  if (total_trx >= 10) {
    const d = settings.last_backup ? new Date(settings.last_backup) : null;
    if (!d || isNaN(d.getTime())) staleDays = -1;
    else if (nowMs - d.getTime() > WEEK) staleDays = Math.floor((nowMs - d.getTime()) / 86400000);
  }

  const gap = 10;
  const tileW = Math.floor((width - 16 * 2 - gap) / 2);
  const chips = [...new Set([total, ...BILLS.filter((b) => b >= total)])].slice(0, 4);

  return (
    <View style={{ flex: 1 }}>
      {!!flash && (
        <View style={[s.toast, { top: insets.top + 10 }]}>
          <Icon name="checkmark-circle" size={24} color={C.mango} style={{ marginRight: 8 }} />
          <Text style={s.toastText}>{flash.text}</Text>
          <TouchableOpacity onPress={undo} accessibilityRole="button" style={s.undo}>
            <Text style={s.undoText}>Batalkan</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: space + (qty > 0 ? 72 : 0) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenTitle title="Kasir" subtitle={subtitle} />

        <View style={s.hero}>
          <View style={{ flex: 1 }}>
            <Text style={s.heroLabel}>Penjualan hari ini</Text>
            <Text style={s.heroValue}>{rp(stats.omzet)}</Text>
          </View>
          <View style={s.pill}>
            <Icon name="receipt-outline" size={15} color="#fff" style={{ marginRight: 6 }} />
            <Text style={s.pillText}>{stats.n} transaksi</Text>
          </View>
        </View>

        {staleDays !== null && (
          <TouchableOpacity style={s.banner} onPress={goSetelan} activeOpacity={0.7} accessibilityRole="button">
            <Icon name="cloud-upload-outline" size={22} color={C.mangoDeep} style={{ marginRight: 10 }} />
            <Text style={s.bannerText}>{staleDays < 0 ? 'Data belum pernah di-backup.' : 'Sudah ' + staleDays + ' hari belum di-backup.'} Ketuk untuk backup.</Text>
            <Icon name="chevron-forward" size={16} color={C.mangoDeep} />
          </TouchableOpacity>
        )}

        {menu.length > 8 && (
          <View style={{ marginBottom: 12 }}>
            <Input value={query} onChangeText={setQuery} placeholder="Cari menu" returnKeyType="search" />
          </View>
        )}
        {menu.length === 0 ? (
          <Empty icon="restaurant-outline" title="Menu masih kosong" text="Tambahkan menu dulu, misalnya nama dagangan dan harganya, lalu mulai jualan." action={<Btn title="Tambah menu" icon="add" onPress={goMenu} />} />
        ) : (
          <View style={[s.grid, { gap }]}>
            {shown.map((m) => (
              <MenuTile key={m.id} m={m} q={cart[m.id] || 0} tileW={tileW} onChange={change} />
            ))}
          </View>
        )}
        {menu.length > 0 && shown.length === 0 && <Text style={[ui.foot, { textAlign: 'center', marginTop: 12 }]}>{'Tidak ada menu bernama "' + query.trim() + '"'}</Text>}
        {menu.length > 0 && qty === 0 && shown.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 18 }}>
            <Icon name="hand-left-outline" size={16} color={C.faint} style={{ marginRight: 8 }} />
            <Text style={ui.foot}>Ketuk menu untuk menambah ke pesanan</Text>
          </View>
        )}
      </ScrollView>

      {qty > 0 && (
        <View style={[s.payWrap, { bottom: space - 8 }]}>
          <TouchableOpacity
            style={s.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Kosongkan pesanan"
            onPress={() => {
              hap.warn();
              reset();
            }}
          >
            <Icon name="trash-outline" size={22} color={C.chili} />
          </TouchableOpacity>
          <Press
            label={'Bayar ' + rp(total)}
            scaleTo={0.97}
            haptic
            onPress={() => setSheet(true)}
            style={s.payBar}
          >
            <Text style={s.payLeft}>{qty} item</Text>
            <Text style={s.payTotal}>{'Bayar ' + rp(total)}</Text>
            <Icon name="chevron-forward" size={20} color="#111A15" />
          </Press>
        </View>
      )}

      <Sheet visible={sheetOpen} onClose={() => setSheet(false)} title="Pembayaran">
        <Text style={s.sTotalLabel}>{qty} item, total</Text>
        <Text style={s.sTotal}>{rp(total)}</Text>
        <View style={s.lines}>
          {items.map((i) => (
            <View key={i.name} style={s.line}>
              <Text style={s.lineText}>{i.qty}x {i.name}</Text>
              <Text style={[s.lineText, money]}>{rp(i.price * i.qty)}</Text>
            </View>
          ))}
        </View>

        <Seg options={PAY} value={pay} onChange={setPay} />

        {pay === 'Tunai' ? (
          <View style={{ marginTop: 6 }}>
            <View style={s.chips}>
              {chips.map((v) => (
                <TouchableOpacity key={v} style={s.chip} onPress={() => { hap.tap(); setRecv(String(v)); }} accessibilityRole="button">
                  <Text style={s.chipText}>{v === total ? 'Uang pas' : rp(v)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {payInput === 'keypad' ? (
              <>
                <View style={s.recv} accessibilityLabel="Uang diterima">
                  {recv === '' ? <Text style={s.recvEmpty}>Uang diterima</Text> : <Text style={s.recvValue}>{'Rp ' + groupDigits(recv)}</Text>}
                </View>
                <Keypad value={recv} onChange={setRecv} />
              </>
            ) : (
              <MoneyInput large value={recv} onChange={setRecv} placeholder="Contoh: 50.000" style={{ marginVertical: 8 }} />
            )}
            {recv !== '' && (
              <View style={[s.result, { backgroundColor: kurang ? C.chiliSoft : C.guavaSoft }]}>
                <Text style={[s.resultLabel, { color: kurang ? C.chili : C.guava }]}>{kurang ? 'Uang kurang' : 'Kembalian'}</Text>
                <Text style={[s.resultValue, { color: kurang ? C.chili : C.guava }]}>{rp(Math.abs(recvNum - total))}</Text>
              </View>
            )}
            {recv === '' && <Text style={[ui.foot, { textAlign: 'center', marginVertical: 10 }]}>Dikosongkan = uang pas</Text>}
          </View>
        ) : (
          <View style={s.qris}>
            <Icon name="qr-code-outline" size={48} color={C.ink} />
            <Text style={[ui.sub, { textAlign: 'center', marginTop: 8 }]}>Minta pelanggan scan QRIS, lalu ketuk simpan setelah pembayaran masuk.</Text>
          </View>
        )}

        <Btn title={'Simpan transaksi  ' + rp(total)} icon="checkmark-circle-outline" onPress={save} disabled={kurang || saving} />
      </Sheet>

      {popOn && (
        <Animated.View pointerEvents="none" style={[s.pop, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
          <Icon name="checkmark" size={72} color="#fff" />
        </Animated.View>
      )}
    </View>
  );
}
