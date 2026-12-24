// Pilihan tampilan menu: warna ubin dan ikon. Disimpan di database sebagai kunci teks.
export const LOOK_COLORS = [
  { key: 'kuning', label: 'Kuning', light: '#FFF1C9', dark: '#3A3015' },
  { key: 'jingga', label: 'Jingga', light: '#FFE8D6', dark: '#3B2A1A' },
  { key: 'merah', label: 'Merah muda', light: '#FCE4EC', dark: '#3A1D28' },
  { key: 'ungu', label: 'Ungu', light: '#EFE6FA', dark: '#2B2240' },
  { key: 'biru', label: 'Biru', light: '#E4EEFB', dark: '#1B2A3D' },
  { key: 'tosca', label: 'Tosca', light: '#D6F2F0', dark: '#12312F' },
  { key: 'hijau', label: 'Hijau', light: '#DDF3E4', dark: '#173222' },
  { key: 'abu', label: 'Abu', light: '#E8EAE6', dark: '#2A2E2B' },
];

// Ikon umum (Ionicons) untuk berbagai jenis usaha.
export const LOOK_ICONS = [
  'restaurant', 'fast-food', 'pizza', 'cafe', 'beer', 'wine', 'ice-cream', 'nutrition', 'water',
  'fish', 'egg', 'leaf', 'flame', 'basket', 'bag-handle', 'shirt', 'gift', 'cut', 'car', 'build',
  'flower', 'paw', 'book', 'pricetag', 'cube', 'sparkles',
];

// Gambar buah buatan sendiri, hanya muncul kalau dipilih.
export const LOOK_FRUITS = ['mangga', 'jambu', 'apel', 'jeruk', 'lemon', 'semangka', 'nanas', 'anggur', 'pisang', 'stroberi', 'cabai', 'minum'];

export const colorFor = (key, dark, seedName) => {
  const hit = LOOK_COLORS.find((c) => c.key === key);
  if (hit) return dark ? hit.dark : hit.light;
  let h = 0;
  for (const ch of String(seedName || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const c = LOOK_COLORS[h % 6];
  return dark ? c.dark : c.light;
};
