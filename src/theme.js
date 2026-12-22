import { StyleSheet } from 'react-native';

// Palet: hijau daun tua + kuning mangga di atas latar abu-hijau muda (gaya daftar "grouped" iOS).
// Tombol aksi utama kuning dengan teks gelap supaya tetap terbaca di bawah matahari.
export const C = {
  ink: '#0F3D2E',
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
  fill: '#EEF0EC', // isi kotak input
  line: '#E1E4DE',
  text: '#111A15',
  muted: '#68756D',
  faint: '#A4ACA6',
};

// Angka pakai huruf sistem dengan lebar sama (tabular) supaya rapi dan tidak "melompat".
export const money = { fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.4 };

export const R = { card: 14, ctl: 12, input: 10 };

export const ui = StyleSheet.create({
  pad: { padding: 12, paddingBottom: 32 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 14 },
  title: { fontSize: 16, fontWeight: '700', color: C.text, letterSpacing: -0.3 },
  sub: { fontSize: 13, color: C.muted, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#CDD1CB', marginVertical: 8 },
  gap: { height: 12 },
});
