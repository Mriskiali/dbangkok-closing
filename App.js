import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, KeyboardAvoidingView, Keyboard, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as SQLite from 'expo-sqlite';

import { initDb, getSettings, listMenu, DEFAULT_BUSINESS_NAME } from './src/db.js';
import { businessDate, dayStartMinutes, prettyDate } from './src/format.js';
import { C } from './src/theme.js';
import { Icon, DialogHost } from './src/components.js';
import Kasir from './src/screens/Kasir.js';
import Closing from './src/screens/Closing.js';
import Laporan from './src/screens/Laporan.js';
import Menu from './src/screens/Menu.js';
import Pengaturan from './src/screens/Pengaturan.js';

// Font ikon tidak boleh menahan aplikasi terlalu lama
const withTimeout = (p, ms) => Promise.race([p, new Promise((resolve) => setTimeout(resolve, ms))]);

const TABS = [
  { key: 'kasir', label: 'Kasir', on: 'cart', off: 'cart-outline' },
  { key: 'closing', label: 'Closing', on: 'receipt', off: 'receipt-outline' },
  { key: 'laporan', label: 'Laporan', on: 'bar-chart', off: 'bar-chart-outline' },
  { key: 'menu', label: 'Menu', on: 'restaurant', off: 'restaurant-outline' },
  { key: 'setelan', label: 'Setelan', on: 'settings', off: 'settings-outline' },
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
  const [viewDateRaw, setViewDateRaw] = useState(null); // null = ikut hari ini
  const [attempt, setAttempt] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [kbOpen, setKbOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Font ikon dimuat dulu supaya ikon tidak berkedip kosong saat pertama dibuka
        const [d] = await Promise.all([SQLite.openDatabaseAsync('kasir.db'), withTimeout(Ionicons.loadFont().catch(() => {}), 3000)]);
        await initDb(d);
        if (alive) setDb(d);
      } catch (e) {
        if (alive) setErr(String((e && e.message) || e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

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

  // Jam sekarang diperbarui tiap menit supaya tanggal ikut ganti kalau aplikasi dibiarkan terbuka semalaman
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const dayStartMin = dayStartMinutes(settings);
  const todayKey = businessDate(clock, dayStartMin);
  const viewDate = viewDateRaw && viewDateRaw <= todayKey ? viewDateRaw : todayKey;
  const setViewDate = useCallback((d) => setViewDateRaw(d), []);
  const bizName = settings.business_name || DEFAULT_BUSINESS_NAME;
  const goKasir = useCallback(() => setTab('kasir'), []);
  const goMenu = useCallback(() => setTab('menu'), []);

  let body;
  if (err) {
    body = (
      <View style={s.center}>
        <Icon name="alert-circle" size={44} color={C.chili} />
        <Text style={{ fontSize: 18, fontWeight: '800', color: C.text, marginTop: 10 }}>Database tidak bisa dibuka</Text>
        <Text style={{ color: C.muted, textAlign: 'center', marginTop: 6 }}>Tutup aplikasi lalu buka lagi. Kalau masih gagal, kabari pembuat aplikasi dengan pesan ini:</Text>
        <Text style={{ color: C.chili, textAlign: 'center', marginTop: 8 }}>{err}</Text>
        <TouchableOpacity
          style={s.retry}
          onPress={() => {
            setErr('');
            setAttempt((a) => a + 1);
          }}
        >
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>Coba lagi</Text>
        </TouchableOpacity>
      </View>
    );
  } else if (!db) {
    body = (
      <View style={s.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  } else if (tab === 'kasir') {
    body = <Kasir db={db} menu={menu} rev={rev} bump={bump} todayKey={todayKey} dayStartMin={dayStartMin} goMenu={goMenu} />;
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
        goKasir={goKasir}
      />
    );
  } else if (tab === 'laporan') {
    body = (
      <Laporan
        db={db}
        rev={rev}
        todayKey={todayKey}
        goKasir={goKasir}
        openDay={(d) => {
          setViewDateRaw(d);
          setTab('closing');
        }}
      />
    );
  } else if (tab === 'menu') {
    body = <Menu key={'menu-' + epoch} db={db} menu={menu} bump={bump} />;
  } else {
    body = <Pengaturan key={'set-' + epoch} db={db} settings={settings} rev={rev} bump={bump} dataChanged={dataChanged} dayStartMin={dayStartMin} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style="dark" />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Image source={require('./assets/icon.png')} style={s.logo} />
        <Text style={s.hTitle} numberOfLines={1}>
          {bizName}
        </Text>
        <Text style={s.hDate}>{prettyDate(todayKey)}</Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={{ flex: 1 }}>{body}</View>
        {!kbOpen && (
          <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 4) }]}>
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <TouchableOpacity key={t.key} style={s.tabItem} onPress={() => setTab(t.key)} activeOpacity={0.6} accessibilityRole="button">
                  <Icon name={on ? t.on : t.off} size={24} color={on ? C.ink : C.faint} />
                  <Text style={[s.tabText, on && { color: C.ink, fontWeight: '700' }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </KeyboardAvoidingView>
      <DialogHost />
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: '#fff', paddingHorizontal: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#CDD1CB' },
  logo: { width: 28, height: 28, borderRadius: 8, marginRight: 9 },
  hTitle: { flex: 1, color: C.text, fontSize: 17, fontWeight: '700', letterSpacing: -0.4 },
  hDate: { color: C.muted, fontSize: 12.5, fontWeight: '600', marginLeft: 8 },
  retry: { marginTop: 18, minHeight: 48, paddingHorizontal: 28, borderRadius: 12, backgroundColor: C.mango, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#CDD1CB', paddingTop: 6 },
  tabItem: { flex: 1, alignItems: 'center', minHeight: 44 },
  tabText: { fontSize: 10.5, color: C.faint, fontWeight: '600', marginTop: 2, letterSpacing: 0.1 },
});
