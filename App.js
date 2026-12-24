import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Keyboard, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BlurView, BlurTargetView } from 'expo-blur';
import { useFonts } from 'expo-font';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as SQLite from 'expo-sqlite';

import { initDb, getSettings, setSetting, listMenu, countTrx, clearMenu, DEFAULT_BUSINESS_NAME } from './src/db.js';
import { businessDate, dayStartMinutes, prettyDate } from './src/format.js';
import { ThemeProvider, useTheme, useStyles, mkUi, F, T } from './src/theme.js';
import { setHaptics, hap } from './src/haptics.js';
import { Icon, Btn, Input, Field, Sheet, DialogHost } from './src/components.js';
import { Fruit } from './src/fruit.js';
import Kasir from './src/screens/Kasir.js';
import Closing from './src/screens/Closing.js';
import Laporan from './src/screens/Laporan.js';
import Menu from './src/screens/Menu.js';
import Pengaturan from './src/screens/Pengaturan.js';

// Font tidak boleh menahan aplikasi terlalu lama
const withTimeout = (p, ms) => Promise.race([p, new Promise((resolve) => setTimeout(resolve, ms))]);

const TABS = [
  { key: 'kasir', label: 'Kasir', on: 'cart', off: 'cart-outline' },
  { key: 'closing', label: 'Closing', on: 'receipt', off: 'receipt-outline' },
  { key: 'laporan', label: 'Laporan', on: 'bar-chart', off: 'bar-chart-outline' },
  { key: 'menu', label: 'Menu', on: 'restaurant', off: 'restaurant-outline' },
  { key: 'setelan', label: 'Setelan', on: 'settings', off: 'settings-outline' },
];

const BAR_H = 64;

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const insets = useSafeAreaInsets();
  const [fontsReady, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const [fontWait, setFontWait] = useState(false);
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
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFontWait(true), 2500);
    return () => clearTimeout(t);
  }, []);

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
        setHaptics(st.haptics !== '0');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev]);

  // Layar sambutan hanya untuk pemakai baru (belum pernah ada transaksi)
  useEffect(() => {
    if (!db) return;
    let alive = true;
    (async () => {
      try {
        const st = await getSettings(db);
        if (st.onboarded) return;
        const n = await countTrx(db);
        if (alive) {
          if (n === 0 && !st.last_backup) setWelcome(true);
          else await setSetting(db, 'onboarded', '1');
        }
      } catch (_e) {
        // tidak penting
      }
    })();
    return () => {
      alive = false;
    };
  }, [db]);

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

  const barBottom = Math.max(insets.bottom, 8) + 4;
  const space = kbOpen ? 16 : BAR_H + barBottom + 16;
  const ready = fontsReady || !!fontError || fontWait;

  return (
    <ThemeProvider mode={settings.theme || 'auto'} glass={settings.glass !== '0'} space={space}>
      <Chrome
        ready={ready}
        db={db}
        err={err}
        retry={() => {
          setErr('');
          setAttempt((a) => a + 1);
        }}
        settings={settings}
        menu={menu}
        rev={rev}
        epoch={epoch}
        tab={tab}
        setTab={setTab}
        viewDateRaw={viewDateRaw}
        setViewDateRaw={setViewDateRaw}
        clock={clock}
        kbOpen={kbOpen}
        bump={bump}
        dataChanged={dataChanged}
        welcome={welcome}
        closeWelcome={() => setWelcome(false)}
        insets={insets}
        barBottom={barBottom}
      />
    </ThemeProvider>
  );
}

const mkApp = (C) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
    h1: { ...T.title, color: C.text, marginTop: 12 },
    p: { ...T.subhead, color: C.muted, textAlign: 'center', marginTop: 6 },
    bar: { position: 'absolute', left: 16, right: 16, height: BAR_H, borderRadius: BAR_H / 2, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: C.glassLine, elevation: 10, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
    item: { flex: 1, height: BAR_H - 12, borderRadius: (BAR_H - 12) / 2, alignItems: 'center', justifyContent: 'center' },
    itemOn: { backgroundColor: C.inkSoft },
    label: { fontFamily: F.s, fontSize: 10.5, color: C.faint, marginTop: 1 },
  });

function Chrome({ ready, db, err, retry, settings, menu, rev, epoch, tab, setTab, viewDateRaw, setViewDateRaw, clock, kbOpen, bump, dataChanged, welcome, closeWelcome, insets, barBottom }) {
  const { C, dark, glass } = useTheme();
  const s = useStyles(mkApp);
  const blurRef = useRef(null);

  const dayStartMin = dayStartMinutes(settings);
  const todayKey = businessDate(clock, dayStartMin);
  const viewDate = viewDateRaw && viewDateRaw <= todayKey ? viewDateRaw : todayKey;
  const setViewDate = useCallback((d) => setViewDateRaw(d), [setViewDateRaw]);
  const bizName = settings.business_name || DEFAULT_BUSINESS_NAME;
  const subtitle = bizName + ', ' + prettyDate(todayKey);
  const goKasir = useCallback(() => setTab('kasir'), [setTab]);
  const goMenu = useCallback(() => setTab('menu'), [setTab]);
  const goSetelan = useCallback(() => setTab('setelan'), [setTab]);
  const payInput = settings.pay_input === 'keyboard' ? 'keyboard' : 'keypad';

  let body;
  if (err) {
    body = (
      <View style={s.center}>
        <Icon name="alert-circle" size={48} color={C.chili} />
        <Text style={s.h1}>Database tidak bisa dibuka</Text>
        <Text style={s.p}>Tutup aplikasi lalu buka lagi. Kalau masih gagal, kabari pembuat aplikasi dengan pesan ini:</Text>
        <Text style={[s.p, { color: C.chili }]}>{err}</Text>
        <Btn title="Coba lagi" onPress={retry} style={{ marginTop: 18, paddingHorizontal: 32 }} />
      </View>
    );
  } else if (!db || !ready) {
    body = (
      <View style={s.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  } else if (tab === 'kasir') {
    body = <Kasir db={db} menu={menu} rev={rev} bump={bump} todayKey={todayKey} dayStartMin={dayStartMin} goMenu={goMenu} goSetelan={goSetelan} subtitle={subtitle} settings={settings} payInput={payInput} />;
  } else if (tab === 'closing') {
    body = <Closing key={viewDate + '-' + epoch} db={db} rev={rev} bump={bump} viewDate={viewDate} setViewDate={setViewDate} todayKey={todayKey} bizName={bizName} goKasir={goKasir} subtitle={subtitle} />;
  } else if (tab === 'laporan') {
    body = (
      <Laporan
        db={db}
        menu={menu}
        rev={rev}
        todayKey={todayKey}
        goKasir={goKasir}
        subtitle={subtitle}
        openDay={(d) => {
          setViewDateRaw(d);
          setTab('closing');
        }}
      />
    );
  } else if (tab === 'menu') {
    body = <Menu key={'menu-' + epoch} db={db} menu={menu} bump={bump} subtitle={subtitle} />;
  } else {
    body = <Pengaturan key={'set-' + epoch} db={db} settings={settings} rev={rev} bump={bump} dataChanged={dataChanged} dayStartMin={dayStartMin} subtitle={subtitle} />;
  }

  const Content = glass ? BlurTargetView : View;
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Content {...(glass ? { ref: blurRef } : {})} style={{ flex: 1, paddingTop: insets.top }}>
          {body}
        </Content>
        {!kbOpen && !!db && !err && (
          <View style={[s.bar, { bottom: barBottom, backgroundColor: glass ? 'transparent' : C.glassSolid }]}>
            {glass && <BlurView blurTarget={blurRef} intensity={70} tint={dark ? 'dark' : 'light'} blurMethod="dimezisBlurViewSdk31Plus" style={StyleSheet.absoluteFill} />}
            {glass && <View style={[StyleSheet.absoluteFill, { backgroundColor: C.glass }]} pointerEvents="none" />}
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[s.item, on && s.itemOn]}
                  onPress={() => {
                    if (!on) hap.select();
                    setTab(t.key);
                  }}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityLabel={t.label}
                >
                  <Icon name={on ? t.on : t.off} size={23} color={on ? C.ink : C.faint} />
                  <Text style={[s.label, on && { color: C.ink, fontFamily: F.b }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </KeyboardAvoidingView>
      <DialogHost />
      {!!db && <Welcome visible={welcome} db={db} onDone={closeWelcome} bump={bump} />}
    </View>
  );
}

function Welcome({ visible, db, onDone, bump }) {
  const { C } = useTheme();
  const ui = useStyles(mkUi);
  const [name, setName] = useState('');
  const finish = async (save, emptyMenu) => {
    try {
      if (save && name.trim()) await setSetting(db, 'business_name', name.trim());
      if (emptyMenu) await clearMenu(db);
      await setSetting(db, 'onboarded', '1');
      bump();
    } catch (_e) {
      // lanjut saja, bisa diatur lagi di Setelan
    }
    onDone();
  };
  return (
    <Sheet visible={visible} onClose={() => finish(false)} title="Selamat datang">
      <View style={{ alignItems: 'center', marginBottom: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.mangoSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
          <Fruit kind="mangga" size={42} />
        </View>
        <Text style={[ui.sub, { textAlign: 'center' }]}>Catat jualan, hitung closing, dan lihat laporan. Semua jalan tanpa internet dan tersimpan di HP ini.</Text>
      </View>
      <Field label="Nama usaha" hint="Dua menu contoh (Mangga dan Jambu Bangkok) sudah disiapkan. Ubah atau hapus kapan saja di tab Menu, atau mulai dengan menu kosong.">
        <Input value={name} onChangeText={setName} placeholder="Contoh: Kedai Buah Segar" returnKeyType="done" />
      </Field>
      <Btn title="Mulai jualan" icon="arrow-forward" onPress={() => finish(true)} />
      <Btn title="Mulai dengan menu kosong" kind="soft" onPress={() => finish(true, true)} style={{ marginTop: 8 }} />
      <TouchableOpacity onPress={() => finish(false)} style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center', marginTop: 4 }} accessibilityRole="button">
        <Text style={[ui.sub, { fontFamily: F.s }]}>Lewati dulu</Text>
      </TouchableOpacity>
    </Sheet>
  );
}
