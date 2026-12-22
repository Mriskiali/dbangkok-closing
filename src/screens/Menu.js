import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { addMenu, updateMenu, deleteMenu } from '../db.js';
import { onlyNum } from '../format.js';
import { C, ui } from '../theme.js';
import { Icon, Btn, Input, MoneyInput, Field, Avatar, Empty, SectionTitle } from '../components.js';

function MenuRow({ item, db, bump }) {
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
    Alert.alert('Hapus menu ' + item.name + '?', 'Menu dihapus dari daftar. Riwayat penjualan yang sudah tercatat tetap aman.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteMenu(db, item.id).then(bump).catch(() => {}) },
    ]);

  return (
    <View style={[ui.card, { marginBottom: 10 }]}>
      <View style={ui.row}>
        <Avatar name={name} size={44} />
        <Input style={{ flex: 1, marginLeft: 10 }} value={name} onChangeText={onName} onBlur={restoreName} placeholder="Nama menu" />
        <TouchableOpacity onPress={del} style={{ paddingLeft: 12, paddingVertical: 8 }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="trash-outline" size={22} color={C.chili} />
        </TouchableOpacity>
      </View>
      <MoneyInput style={{ marginTop: 10 }} value={price} onChange={onPrice} placeholder="Harga, contoh: 15.000" />
    </View>
  );
}

export default function Menu({ db, menu, bump }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    try {
      await addMenu(db, { name: n, price: onlyNum(price) });
      setName('');
      setPrice('');
      bump();
    } catch (e) {
      Alert.alert('Menu belum tersimpan', String((e && e.message) || e) + '\n\nCoba tambah lagi.');
    }
  };

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <View style={ui.card}>
        <Text style={[ui.title, { marginBottom: 12 }]}>Tambah menu baru</Text>
        <Field label="Nama menu">
          <Input placeholder="Contoh: Rujak Buah" value={name} onChangeText={setName} />
        </Field>
        <Field label="Harga">
          <MoneyInput value={price} onChange={setPrice} placeholder="Contoh: 15.000" />
        </Field>
        <Btn title="Tambah ke daftar" icon="add" onPress={add} disabled={!name.trim()} />
      </View>

      <SectionTitle title={'Daftar menu (' + menu.length + ')'} hint="Ketik langsung di kolom untuk mengubah nama atau harga. Perubahan tersimpan otomatis." />
      {menu.length === 0 ? (
        <View style={ui.card}>
          <Empty icon="restaurant-outline" title="Belum ada menu" text="Isi form di atas, menu langsung muncul di tab Kasir." />
        </View>
      ) : (
        menu.map((m) => <MenuRow key={m.id} item={m} db={db} bump={bump} />)
      )}
    </ScrollView>
  );
}
