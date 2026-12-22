import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C, ui, money } from './theme.js';
import { emojiFor, groupDigits, initialOf } from './format.js';

export function Icon({ name, size = 20, color = C.text, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

// Tombol ikon dengan area sentuh 44x44 (batas nyaman jari)
export function IconBtn({ name, color = C.muted, onPress, label, size = 22, style }) {
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={label} activeOpacity={0.6} style={[{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name={name} size={size} color={color} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------- tombol

const KINDS = {
  primary: { box: { backgroundColor: C.mango }, text: { color: C.ink }, icon: C.ink },
  ink: { box: { backgroundColor: C.ink }, text: { color: '#fff' }, icon: '#fff' },
  outline: { box: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.ink }, text: { color: C.ink }, icon: C.ink },
  soft: { box: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.line }, text: { color: C.text }, icon: C.ink },
  danger: { box: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.chili }, text: { color: C.chili }, icon: C.chili },
};

export function Btn({ title, onPress, kind = 'primary', icon, disabled, style }) {
  const k = KINDS[kind] || KINDS.primary;
  return (
    <TouchableOpacity activeOpacity={0.8} disabled={disabled} onPress={onPress} style={[s.btn, k.box, disabled && { opacity: 0.4 }, style]}>
      {!!icon && <Icon name={icon} size={20} color={k.icon} style={{ marginRight: 8 }} />}
      <Text style={[s.btnText, k.text]}>{title}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------- input

export function Input({ style, ...props }) {
  return <TextInput placeholderTextColor={C.faint} style={[s.input, style]} {...props} />;
}

// Kotak uang: awalan "Rp", angka otomatis dikasih titik ribuan. `value` berupa string digit.
export function MoneyInput({ value, onChange, placeholder, style, large }) {
  return (
    <View style={[s.moneyBox, style]}>
      <Text style={[s.moneyPrefix, large && { fontSize: 18 }]}>Rp</Text>
      <TextInput
        style={[s.moneyInput, large && { fontSize: 22 }, value === '' && s.moneyEmpty]}
        keyboardType="number-pad"
        value={groupDigits(value)}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 12))}
      />
    </View>
  );
}

export function Field({ label, hint, children, style }) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {!!label && <Text style={s.label}>{label}</Text>}
      {children}
      {!!hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

// ---------------------------------------------------------------- bagian lain

const PASTELS = ['#FFF1C9', '#DDF3E4', '#E4EEFB', '#FCE4EC', '#EFE6FA', '#FFE8D6'];
export function Avatar({ name, size = 44, bg }) {
  const e = emojiFor(name);
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg || PASTELS[h % PASTELS.length], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: e ? size * 0.52 : size * 0.4, fontWeight: '800', color: C.ink }}>{e || initialOf(name)}</Text>
    </View>
  );
}

// Judul langkah bernomor (dipakai di Closing karena memang berurutan)
export function Step({ n, title, hint }) {
  return (
    <View style={s.step}>
      <View style={s.stepNum}>
        <Text style={s.stepNumText}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={ui.title}>{title}</Text>
        {!!hint && <Text style={ui.sub}>{hint}</Text>}
      </View>
    </View>
  );
}

export function SectionTitle({ title, hint, style }) {
  return (
    <View style={[{ marginTop: 20, marginBottom: 8, marginLeft: 2 }, style]}>
      <Text style={ui.title}>{title}</Text>
      {!!hint && <Text style={ui.sub}>{hint}</Text>}
    </View>
  );
}

export function Empty({ icon, title, text, action }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={30} color={C.ink2} />
      </View>
      <Text style={[ui.title, { textAlign: 'center' }]}>{title}</Text>
      {!!text && <Text style={[ui.sub, { textAlign: 'center', marginTop: 4, maxWidth: 280 }]}>{text}</Text>}
      {!!action && <View style={{ marginTop: 14 }}>{action}</View>}
    </View>
  );
}

// Pilihan 2-3 opsi (Tunai / QRIS)
export function Seg({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <TouchableOpacity key={o.key} activeOpacity={0.8} style={[s.segItem, on && s.segOn]} onPress={() => onChange(o.key)}>
            <Icon name={o.icon} size={18} color={on ? '#fff' : C.muted} style={{ marginRight: 6 }} />
            <Text style={[s.segText, on && { color: '#fff' }]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const Money = ({ children, style }) => <Text style={[money, style]}>{children}</Text>;

const s = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '800', letterSpacing: -0.1 },
  input: { minWidth: 0, minHeight: 48, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, fontSize: 16, backgroundColor: '#fff', color: C.text },
  moneyBox: { minWidth: 0, minHeight: 48, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  moneyPrefix: { fontSize: 15, fontWeight: '800', color: C.muted, marginRight: 8 },
  moneyInput: { flex: 1, minWidth: 0, fontSize: 18, color: C.text, paddingVertical: 8, ...money },
  moneyEmpty: { fontFamily: undefined, fontWeight: '400', fontSize: 16 },
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 5, lineHeight: 17 },
  step: { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10 },
  stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  stepNumText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.guavaSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  seg: { flexDirection: 'row', backgroundColor: C.paper, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: C.line },
  segItem: { flex: 1, minHeight: 48, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.ink },
  segText: { fontSize: 15, fontWeight: '800', color: C.muted },
});
