import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { addMenu, updateMenu, deleteMenu, moveMenu } from '../db.js';
import { onlyNum } from '../format.js';
import { R, F, T, useTheme, useStyles, useSpace, mkUi } from '../theme.js';
import { hap } from '../haptics.js';
import { IconBtn, Btn, Input, MoneyInput, Field, Avatar, Empty, ScreenTitle, alert } from '../components.js';

const mk = (C) =>
  StyleSheet.create({
    row: { backgroundColor: C.card, borderRadius: R.card, padding: 12, marginBottom: 10 },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 6, marginHorizontal: 4 },
    headTitle: { ...T.footnote, fontFamily: F.s, color: C.muted },
    order: { minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' },
    orderText: { ...T.callout, fontFamily: F.b, color: C.ink },
  });

function MenuRow({ item, db, bump, ordering, first, last }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(item.price ? String(item.price) : '');

  // Simpan langsung setiap kali mengetik (nama kosong tidak disimpan).
  const persist = (n, pr) => {
    const nm = n.trim();
    if (!nm) return;
    updateMenu(db, item.id, { name: nm, price: onlyNum(pr) }).then(bump).catch(() => {});
  };
  const onName = (v) => {
    setName(v);
    persist(v, price);
  };
  const onPrice = (t) => {
    setPrice(t);
    persist(name, t);
  };
  const restoreName = () => {
    if (!name.trim()) setName(item.name);
  };

  const del = () =>
    alert('Hapus menu ' + item.name + '?', 'Menu dihapus dari daftar. Riwayat penjualan yang sudah tercatat tetap aman.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteMenu(db, item.id).then(bump).catch(() => {}) },
    ]);
  const move = (dir) => {
    hap.tap();
    moveMenu(db, item.id, dir).then(bump).catch(() => {});
  };

  return (
    <View style={s.row}>
      <View style={ui.row}>
        <Avatar name={name} size={42} />
        <Input style={{ flex: 1, marginLeft: 10 }} value={name} onChangeText={onName} onBlur={restoreName} placeholder="Nama menu" />
        {ordering ? (
          <View style={{ flexDirection: 'row', marginLeft: 2 }}>
            <IconBtn name="arrow-up-circle" size={28} color={first ? C.line : C.ink} label={'Naikkan ' + item.name} onPress={first ? undefined : () => move(-1)} />
            <IconBtn name="arrow-down-circle" size={28} color={last ? C.line : C.ink} label={'Turunkan ' + item.name} onPress={last ? undefined : () => move(1)} />
          </View>
        ) : (
          <IconBtn name="trash-outline" color={C.chili} label={'Hapus menu ' + item.name} onPress={del} style={{ marginLeft: 2 }} />
        )}
      </View>
      <MoneyInput style={{ marginTop: 10 }} value={price} onChange={onPrice} placeholder="Harga, contoh: 15.000" />
    </View>
  );
}

export default function Menu({ db, menu, bump, subtitle }) {
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const space = useSpace();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [ordering, setOrdering] = useState(false);

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    try {
      await addMenu(db, { name: n, price: onlyNum(price) });
      setName('');
      setPrice('');
      hap.success();
      bump();
    } catch (e) {
      alert('Menu belum tersimpan', String((e && e.message) || e) + '\n\nCoba tambah lagi.', [{ text: 'OK' }], { tone: 'bad' });
    }
  };

  return (
    <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: space }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <ScreenTitle title="Menu" subtitle={subtitle} />
      <View style={ui.card}>
        <Text style={[ui.title, { marginBottom: 14 }]}>Tambah menu baru</Text>
        <Field label="Nama menu">
          <Input placeholder="Contoh: Rujak Buah" value={name} onChangeText={setName} />
        </Field>
        <Field label="Harga">
          <MoneyInput value={price} onChange={setPrice} placeholder="Contoh: 15.000" />
        </Field>
        <Btn title="Tambah ke daftar" icon="add" onPress={add} disabled={!name.trim()} />
      </View>

      <View style={s.head}>
        <Text style={s.headTitle}>{'Daftar menu (' + menu.length + ')'}</Text>
        {menu.length > 1 && (
          <TouchableOpacity style={s.order} onPress={() => setOrdering((v) => !v)} accessibilityRole="button">
            <Text style={s.orderText}>{ordering ? 'Selesai' : 'Urutkan'}</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={[ui.foot, { marginHorizontal: 4, marginBottom: 10 }]}>
        {ordering ? 'Pakai panah untuk mengatur urutan menu di tab Kasir.' : 'Ketik langsung di kolom untuk mengubah nama atau harga. Perubahan tersimpan otomatis.'}
      </Text>
      {menu.length === 0 ? (
        <View style={ui.card}>
          <Empty icon="restaurant-outline" title="Belum ada menu" text="Isi form di atas, menu langsung muncul di tab Kasir." />
        </View>
      ) : (
        menu.map((m, i) => <MenuRow key={m.id} item={m} db={db} bump={bump} ordering={ordering} first={i === 0} last={i === menu.length - 1} />)
      )}
    </ScrollView>
  );
}
