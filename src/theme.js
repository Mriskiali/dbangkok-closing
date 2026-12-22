import { Platform, StyleSheet } from 'react-native';

// Palet: hijau daun tua + kuning mangga. Tombol aksi kuning dengan teks gelap supaya tetap
// terbaca di bawah matahari. Tanpa bayangan, struktur dibentuk garis tipis.
export const C = {
  ink: '#0F3D2E',
  ink2: '#1B5E45',
  mango: '#FFB000',
  mangoSoft: '#FFF1C9',
  mangoDeep: '#8A5E00',
  guava: '#2E9E5B',
  guavaSoft: '#DDF3E4',
  chili: '#D7263D',
  chiliSoft: '#FDE7EA',
  paper: '#F6F7F3',
  card: '#FFFFFF',
  line: '#E2E7DF',
  text: '#17231D',
  muted: '#5F6F66',
  faint: '#9AA89F',
};

// Angka harga pakai huruf condensed seperti papan harga lapak (Android). Tempat lain fallback ke font sistem.
export const F = { num: Platform.select({ android: 'sans-serif-condensed', default: undefined }) };
export const money = { fontFamily: F.num, fontWeight: '700', fontVariant: ['tabular-nums'] };

export const ui = StyleSheet.create({
  pad: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '800', color: C.text, letterSpacing: -0.2 },
  sub: { fontSize: 13, color: C.muted, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 8 },
  gap: { height: 14 },
});
