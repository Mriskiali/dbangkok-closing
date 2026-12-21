import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

export const C = {
  primary: '#2F9E44',
  primaryDark: '#237A34',
  primarySoft: '#E3F4E7',
  bg: '#F3F5F3',
  card: '#FFFFFF',
  text: '#1B1F1D',
  muted: '#6B7280',
  line: '#E5E7EB',
  danger: '#C92A2A',
  dangerSoft: '#FDECEC',
  warn: '#B45309',
  ok: '#2B8A3E',
};

export const ui = StyleSheet.create({
  pad: { padding: 12, paddingBottom: 32 },
  card: { backgroundColor: C.card, borderRadius: 12, padding: 12 },
  section: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: 18, marginBottom: 6, marginLeft: 2, textTransform: 'uppercase', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 6 },
  empty: { textAlign: 'center', color: '#9CA3AF', paddingVertical: 12 },
  note: { fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 17 },
  input: { minWidth: 0, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, backgroundColor: '#fff', color: C.text },
  btn: { borderRadius: 10, paddingVertical: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '700' },
  btnDisabled: { opacity: 0.45 },
});

const kinds = {
  primary: { btn: { backgroundColor: C.primary }, text: { color: '#fff' } },
  dark: { btn: { backgroundColor: '#1F2937' }, text: { color: '#fff' } },
  ghost: { btn: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.primary }, text: { color: C.primaryDark } },
  danger: { btn: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.danger }, text: { color: C.danger } },
  soft: { btn: { backgroundColor: '#E5E7EB' }, text: { color: C.text } },
};

export function Btn({ title, onPress, kind = 'primary', disabled, style }) {
  const k = kinds[kind] || kinds.primary;
  return (
    <TouchableOpacity activeOpacity={0.8} disabled={disabled} onPress={onPress} style={[ui.btn, k.btn, disabled && ui.btnDisabled, style]}>
      <Text style={[ui.btnText, k.text]}>{title}</Text>
    </TouchableOpacity>
  );
}
