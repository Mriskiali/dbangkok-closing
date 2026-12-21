import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Keyboard, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SQLite from 'expo-sqlite';

import { initDb, getSettings, listMenu, DEFAULT_BUSINESS_NAME } from './src/db.js';
import { dateKey } from './src/format.js';
import { C } from './src/theme.js';
import Kasir from './src/screens/Kasir.js';
import Closing from './src/screens/Closing.js';
import Laporan from './src/screens/Laporan.js';
import Menu from './src/screens/Menu.js';
import Pengaturan from './src/screens/Pengaturan.js';

const TABS = [
  ['kasir', 'Kasir'],
  ['closing', 'Closing'],
  ['laporan', 'Laporan'],
  ['menu', 'Menu'],
  ['setelan', 'Setelan'],
];

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const insets = useSafeAreaInsets();
  const [db, setDb] = useState(null);
  const [err, setErr] = useState('');
  const [settings, setSettings] = useState({});
  const [menu, setMenu] = useState([]);
  const [rev, setRev] = useState(0); // naik setiap ada perubahan data
  const [epoch, setEpoch] = useState(0); // naik kalau data diganti besar-besaran (import/hapus)
  const [tab, setTab] = useState('kasir');
  const [viewDate, setViewDate] = useState(dateKey(new Date()));
  const [kbOpen, setKbOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const d = await SQLite.openDatabaseAsync('kasir.db');
        await initDb(d);
        if (alive) setDb(d);
      } catch (e) {
        if (alive) setErr(String((e && e.message) || e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!db) return undefined;
    let alive = true;
    Promise.all([getSettings(db), listMenu(db)])
      .then(([st, mn]) => {
        if (!alive) return;
        setSettings(st);
        setMenu(mn);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev]);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  const bump = useCallback(() => setRev((r) => r + 1), []);
  const dataChanged = useCallback(() => {
    setEpoch((e) => e + 1);
    setRev((r) => r + 1);
  }, []);

  const todayKey = dateKey(new Date());
  const bizName = settings.business_name || DEFAULT_BUSINESS_NAME;

  let body;
  if (err) {
    body = (
      <View style={s.center}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: C.danger, marginBottom: 8 }}>Database gagal dibuka</Text>
        <Text style={{ color: C.muted, textAlign: 'center' }}>{err}</Text>
      </View>
    );
  } else if (!db) {
    body = (
      <View style={s.center}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  } else if (tab === 'kasir') {
    body = <Kasir db={db} menu={menu} rev={rev} bump={bump} todayKey={todayKey} />;
  } else if (tab === 'closing') {
    body = (
      <Closing
        key={viewDate + '-' + epoch}
        db={db}
        rev={rev}
        bump={bump}
        viewDate={viewDate}
        setViewDate={setViewDate}
        todayKey={todayKey}
        bizName={bizName}
      />
    );
  } else if (tab === 'laporan') {
    body = (
      <Laporan
        db={db}
        rev={rev}
        openDay={(d) => {
          setViewDate(d);
          setTab('closing');
        }}
      />
    );
  } else if (tab === 'menu') {
    body = <Menu key={'menu-' + epoch} db={db} menu={menu} bump={bump} />;
  } else {
    body = <Pengaturan key={'set-' + epoch} db={db} settings={settings} rev={rev} bump={bump} dataChanged={dataChanged} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.headerText} numberOfLines={1}>
          {bizName}
        </Text>
        <Text style={s.headerSub}>Kasir dan closing harian</Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={{ flex: 1 }}>{body}</View>
        {!kbOpen && (
          <View style={[s.tabBar, { paddingBottom: insets.bottom }]}>
            {TABS.map(([k, label]) => (
              <TouchableOpacity key={k} style={s.tabItem} onPress={() => setTab(k)}>
                {tab === k && <View style={s.tabLine} />}
                <Text style={[s.tabText, tab === k && { color: C.primary, fontWeight: '800' }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.primary, paddingHorizontal: 16, paddingBottom: 12 },
  headerText: { color: '#fff', fontSize: 19, fontWeight: '800' },
  headerSub: { color: '#C3F0CC', fontSize: 12, marginTop: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { fontSize: 13, color: C.muted },
  tabLine: { position: 'absolute', top: 0, height: 3, width: '60%', backgroundColor: C.primary, borderRadius: 2 },
});
