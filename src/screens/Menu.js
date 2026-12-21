import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert } from 'react-native';
import { addMenu, updateMenu, deleteMenu } from '../db.js';
import { onlyNum, rp } from '../format.js';
import { C, ui, Btn } from '../theme.js';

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
  const onPrice = (v) => {
    const t = v.replace(/[^0-9]/g, '');
    setPrice(t);
    persist(name, t);
  };
  const restoreName = () => {
    if (!name.trim()) setName(item.name);
  };

  const del = () =>
    Alert.alert('Hapus menu?', item.name + ' dihapus dari daftar. Riwayat penjualan lama tetap aman.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteMenu(db, item.id).then(bump).catch(() => {}) },
    ]);

  return (
    <View style={[ui.row, { marginBottom: 10 }]}>
      <TextInput style={[ui.input, { flex: 1 }]} value={name} onChangeText={onName} onBlur={restoreName} />
      <TextInput
        style={[ui.input, { width: 100, marginLeft: 8, textAlign: 'right' }]}
        keyboardType="numeric"
        placeholder="0"
        value={price}
        onChangeText={onPrice}
      />
      <TouchableOpacity onPress={del} style={{ paddingLeft: 12, paddingVertical: 6 }}>
        <Text style={{ color: C.danger, fontSize: 20 }}>✕</Text>
      </TouchableOpacity>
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
      Alert.alert('Gagal menambah menu', String((e && e.message) || e));
    }
  };

  return (
    <ScrollView contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <Text style={[ui.section, { marginTop: 4 }]}>Tambah menu</Text>
      <View style={ui.card}>
        <TextInput style={[ui.input, { marginBottom: 10 }]} placeholder="Nama menu" value={name} onChangeText={setName} />
        <TextInput
          style={[ui.input, { marginBottom: 10 }]}
          placeholder="Harga (angka)"
          keyboardType="numeric"
          value={price}
          onChangeText={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
        />
        {!!price && <Text style={[ui.note, { marginTop: -4, marginBottom: 8 }]}>{rp(onlyNum(price))}</Text>}
        <Btn title="+ Tambah" onPress={add} disabled={!name.trim()} />
      </View>

      <Text style={ui.section}>Daftar menu (ketik langsung untuk mengubah)</Text>
      <View style={ui.card}>
        {menu.length === 0 && <Text style={ui.empty}>Belum ada menu.</Text>}
        {menu.map((m) => (
          <MenuRow key={m.id} item={m} db={db} bump={bump} />
        ))}
      </View>
    </ScrollView>
  );
}
