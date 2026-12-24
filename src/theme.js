import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme, Platform } from 'react-native';

// ---------------------------------------------------------------- warna

// Palet: hijau daun tua + kuning mangga. Tombol aksi utama kuning dengan teks gelap
// supaya tetap terbaca di bawah matahari. Dua versi: terang dan gelap.
export const LIGHT = {
  dark: false,
  ink: '#0F3D2E', // teks/ikon aksen
  inkBg: '#0F3D2E', // permukaan hijau pekat (hero, tombol ink)
  onInk: '#FFFFFF',
  ink2: '#1B5E45',
  inkSoft: '#E3EEE8',
  mango: '#FFB000',
  mangoSoft: '#FFF3D1',
  mangoDeep: '#8A5E00',
  guava: '#23894C',
  guavaSoft: '#E0F2E6',
  chili: '#D7263D',
  chiliSoft: '#FDE9EC',
  paper: '#F2F3EF',
  card: '#FFFFFF',
  fill: '#EEF0EC',
  line: '#E1E4DE',
  sep: '#D3D7D0',
  text: '#111A15',
  muted: '#68756D',
  faint: '#A4ACA6',
  segTrack: '#E6E9E3',
  segThumb: '#FFFFFF',
  barSoft: '#9CC7B0', // batang grafik biasa
  glass: 'rgba(255,255,255,0.72)',
  glassSolid: '#FFFFFF',
  glassLine: 'rgba(15,61,46,0.10)',
  backdrop: 'rgba(8,24,17,0.5)',
  heroLabel: '#9FD3B8',
  heroSub: '#CFE8DB',
};

export const DARK = {
  dark: true,
  ink: '#7FDDAE',
  inkBg: '#1B6048',
  onInk: '#FFFFFF',
  ink2: '#4CC38C',
  inkSoft: '#1A2D25',
  mango: '#FFB000',
  mangoSoft: '#3A2E12',
  mangoDeep: '#FFCB57',
  guava: '#4CD08A',
  guavaSoft: '#16301F',
  chili: '#FF6B7D',
  chiliSoft: '#3B1B21',
  paper: '#0B110E',
  card: '#161F1B',
  fill: '#202B26',
  line: '#27322C',
  sep: '#2B3730',
  text: '#F1F5F2',
  muted: '#9BA9A1',
  faint: '#66736B',
  segTrack: '#202B26',
  segThumb: '#3A4841',
  barSoft: '#2F6B52',
  glass: 'rgba(22,31,27,0.72)',
  glassSolid: '#161F1B',
  glassLine: 'rgba(255,255,255,0.10)',
  backdrop: 'rgba(0,0,0,0.65)',
  heroLabel: '#9FD3B8',
  heroSub: '#CFE8DB',
};

// Efek kaca (blur) hanya dipakai di Android 12 ke atas, karena di bawah itu berat.
export const GLASS_OK = (Platform.OS === 'android' && Number(Platform.Version) >= 31) || (typeof window !== 'undefined' && !!window.__glass);

// ---------------------------------------------------------------- huruf

// Inter dipakai sebagai pengganti SF Pro (SF tidak boleh dipakai di Android).
export const F = { r: 'Inter_400Regular', m: 'Inter_500Medium', s: 'Inter_600SemiBold', b: 'Inter_700Bold', x: 'Inter_800ExtraBold' };

// Skala tulisan ala iOS
export const T = {
  largeTitle: { fontFamily: F.b, fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  title: { fontFamily: F.b, fontSize: 20, lineHeight: 26, letterSpacing: -0.5 },
  headline: { fontFamily: F.s, fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: F.r, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  callout: { fontFamily: F.m, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  subhead: { fontFamily: F.r, fontSize: 14, lineHeight: 19, letterSpacing: -0.1 },
  footnote: { fontFamily: F.r, fontSize: 12.5, lineHeight: 17 },
  caption: { fontFamily: F.m, fontSize: 11, lineHeight: 14 },
};

// Angka: lebar sama (tabular) supaya rapi dan tidak "melompat".
export const money = { fontFamily: F.b, fontVariant: ['tabular-nums'], letterSpacing: -0.5 };

export const R = { card: 18, ctl: 14, input: 12, sheet: 28 };

// ---------------------------------------------------------------- konteks tema

const Ctx = createContext({ C: LIGHT, dark: false, glass: false });
const SpaceCtx = createContext(96);

export function ThemeProvider({ mode = 'auto', glass = true, space = 96, children }) {
  const sys = useColorScheme();
  const dark = mode === 'dark' || (mode !== 'light' && sys === 'dark');
  const value = useMemo(() => ({ C: dark ? DARK : LIGHT, dark, glass: !!glass && GLASS_OK }), [dark, glass]);
  return (
    <Ctx.Provider value={value}>
      <SpaceCtx.Provider value={space}>{children}</SpaceCtx.Provider>
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);
export const useSpace = () => useContext(SpaceCtx);

// Gaya yang bergantung warna dibuat sekali per tema: useStyles(mk) dengan mk = (C) => StyleSheet.create({...})
export function useStyles(mk) {
  const { C } = useTheme();
  return useMemo(() => mk(C), [mk, C]);
}

export const mkUi = (C) =>
  StyleSheet.create({
    pad: { paddingHorizontal: 16, paddingTop: 4 },
    card: { backgroundColor: C.card, borderRadius: R.card, padding: 16 },
    title: { ...T.headline, color: C.text },
    sub: { ...T.subhead, color: C.muted },
    foot: { ...T.footnote, color: C.muted },
    row: { flexDirection: 'row', alignItems: 'center' },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.sep, marginVertical: 8 },
  });
