import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, KeyboardAvoidingView, Keyboard, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as SQLite from 'expo-sqlite';

import { initDb, getSettings, listMenu, DEFAULT_BUSINESS_NAME } from './src/db.js';
import { businessDate, prettyDate } from './src/format.js';
import { C } from './src/theme.js';
import { Icon } from './src/components.js';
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

  const dayStartHour = Math.min(6, Math.max(0, parseInt(settings.day_start_hour, 10) || 0));
  const todayKey = businessDate(clock, dayStartHour);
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
    body = <Kasir db={db} menu={menu} rev={rev} bump={bump} todayKey={todayKey} dayStartHour={dayStartHour} goMenu={goMenu} />;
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
    body = <Pengaturan key={'set-' + epoch} db={db} settings={settings} rev={rev} bump={bump} dataChanged={dataChanged} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style="light" />
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <Image source={require('./assets/icon.png')} style={s.logo} />
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle} numberOfLines={1}>
            {bizName}
          </Text>
          <Text style={s.hDate}>{prettyDate(todayKey)}</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={{ flex: 1 }}>{body}</View>
        {!kbOpen && (
          <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <TouchableOpacity key={t.key} style={s.tabItem} onPress={() => setTab(t.key)} activeOpacity={0.7}>
                  <View style={[s.pill, on && { backgroundColor: C.mangoSoft }]}>
                    <Icon name={on ? t.on : t.off} size={22} color={on ? C.ink : C.muted} />
                  </View>
                  <Text style={[s.tabText, on && { color: C.ink, fontWeight: '800' }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.ink, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  logo: { width: 40, height: 40, borderRadius: 11, marginRight: 12 },
  hTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  hDate: { color: '#A9D8BF', fontSize: 13, marginTop: 1 },
  retry: { marginTop: 18, minHeight: 48, paddingHorizontal: 28, borderRadius: 14, backgroundColor: C.mango, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 },
  tabItem: { flex: 1, alignItems: 'center' },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 12, color: C.muted, fontWeight: '600', marginTop: 2, marginBottom: 2 },
});
