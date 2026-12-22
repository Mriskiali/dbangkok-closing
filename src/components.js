import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C, R, ui, money } from './theme.js';
import { emojiFor, groupDigits, initialOf, minToHHMM, MAX_DAY_START } from './format.js';

export function Icon({ name, size = 20, color = C.text, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

// Tombol ikon dengan area sentuh 44x44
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
  outline: { box: { backgroundColor: C.inkSoft }, text: { color: C.ink }, icon: C.ink }, // "tinted" ala iOS
  soft: { box: { backgroundColor: C.fill }, text: { color: C.text }, icon: C.ink },
  danger: { box: { backgroundColor: C.chiliSoft }, text: { color: C.chili }, icon: C.chili },
  dangerSolid: { box: { backgroundColor: C.chili }, text: { color: '#fff' }, icon: '#fff' },
};

export function Btn({ title, onPress, kind = 'primary', icon, disabled, style, small }) {
  const k = KINDS[kind] || KINDS.primary;
  return (
    <TouchableOpacity activeOpacity={0.75} disabled={disabled} onPress={onPress} accessibilityRole="button" style={[s.btn, small && s.btnSmall, k.box, disabled && { opacity: 0.35 }, style]}>
      {!!icon && <Icon name={icon} size={small ? 18 : 20} color={k.icon} style={{ marginRight: 7 }} />}
      <Text style={[s.btnText, small && { fontSize: 15 }, k.text]}>{title}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------- input

export function Input({ style, onFocus, onBlur, ...props }) {
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor={C.faint}
      style={[s.input, focus && s.focus, style]}
      onFocus={(e) => {
        setFocus(true);
        if (onFocus) onFocus(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        if (onBlur) onBlur(e);
      }}
      {...props}
    />
  );
}

// Kotak uang: awalan "Rp", angka otomatis dikasih titik ribuan. `value` berupa string digit.
export function MoneyInput({ value, onChange, placeholder, style, large }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.moneyBox, focus && s.focus, style]}>
      <Text style={[s.moneyPrefix, large && { fontSize: 17 }]}>Rp</Text>
      <TextInput
        style={[s.moneyInput, large && { fontSize: 22 }, value === '' && s.moneyEmpty]}
        keyboardType="number-pad"
        value={groupDigits(value)}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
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

// ---------------------------------------------------------------- daftar ala iOS

// Kartu berisi baris-baris yang dipisah garis tipis (garis mulai dari `inset`).
export function Group({ children, style, inset = 14 }) {
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[s.group, style]}>
      {kids.map((c, i) => (
        <View key={c.key != null ? c.key : i}>
          {i > 0 && <View style={[s.sep, { marginLeft: inset }]} />}
          {c}
        </View>
      ))}
    </View>
  );
}

// Baris menu seperti di Pengaturan iPhone: kotak ikon berwarna, judul, nilai di kanan, panah.
export function ListRow({ icon, tone = 'ink', title, sub, value, onPress, disabled }) {
  const T = { ink: [C.inkSoft, C.ink], red: [C.chiliSoft, C.chili], mango: [C.mangoSoft, C.mangoDeep] }[tone] || [C.inkSoft, C.ink];
  return (
    <TouchableOpacity activeOpacity={0.6} onPress={onPress} disabled={disabled} accessibilityRole="button" style={[s.lrow, disabled && { opacity: 0.4 }]}>
      <View style={[s.lrowIcon, { backgroundColor: T[0] }]}>
        <Icon name={icon} size={18} color={T[1]} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.lrowTitle, tone === 'red' && { color: C.chili }]}>{title}</Text>
        {!!sub && <Text style={[ui.sub, { fontSize: 12.5, lineHeight: 17 }]}>{sub}</Text>}
      </View>
      {!!value && <Text style={s.lrowValue}>{value}</Text>}
      <Icon name="chevron-forward" size={16} color={C.faint} style={{ marginLeft: 6 }} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------- bagian lain

const PASTELS = ['#FFF1C9', '#DDF3E4', '#E4EEFB', '#FCE4EC', '#EFE6FA', '#FFE8D6'];
export function Avatar({ name, size = 44, bg }) {
  const e = emojiFor(name);
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg || PASTELS[h % PASTELS.length], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: e ? size * 0.55 : size * 0.4, fontWeight: '800', color: C.ink }}>{e || initialOf(name)}</Text>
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
        {!!hint && <Text style={[ui.sub, { fontSize: 12.5 }]}>{hint}</Text>}
      </View>
    </View>
  );
}

export function SectionTitle({ title, hint, style }) {
  return (
    <View style={[{ marginTop: 18, marginBottom: 8, marginHorizontal: 4 }, style]}>
      <Text style={s.sectionTitle}>{title}</Text>
      {!!hint && <Text style={[ui.sub, { fontSize: 12.5 }]}>{hint}</Text>}
    </View>
  );
}

export function Empty({ icon, title, text, action }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={26} color={C.ink2} />
      </View>
      <Text style={[ui.title, { textAlign: 'center' }]}>{title}</Text>
      {!!text && <Text style={[ui.sub, { textAlign: 'center', marginTop: 4, maxWidth: 280 }]}>{text}</Text>}
      {!!action && <View style={{ marginTop: 12 }}>{action}</View>}
    </View>
  );
}

// Kontrol segmen ala iOS (Tunai / QRIS): jalur abu-abu dengan "kapsul" putih untuk pilihan aktif.
export function Seg({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <TouchableOpacity key={o.key} activeOpacity={0.8} accessibilityRole="button" style={[s.segItem, on && s.segOn]} onPress={() => onChange(o.key)}>
            <Icon name={o.icon} size={16} color={on ? C.ink : C.muted} style={{ marginRight: 6 }} />
            <Text style={[s.segText, on && { color: C.ink }]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const Money = ({ children, style }) => <Text style={[money, style]}>{children}</Text>;

// ---------------------------------------------------------------- pop-up (pengganti Alert bawaan)

let host = null;

// Dipakai seperti Alert.alert(judul, pesan, tombol), ditambah opts { icon, tone: 'good' | 'warn' | 'bad' }.
export function alert(title, message, buttons, opts) {
  const b = buttons && buttons.length ? buttons : [{ text: 'OK' }];
  if (host) host({ title, message, buttons: b, ...(opts || {}) });
}

const TONES = {
  good: [C.guavaSoft, C.guava, 'checkmark-circle'],
  warn: [C.mangoSoft, C.mangoDeep, 'alert-circle'],
  bad: [C.chiliSoft, C.chili, 'alert-circle'],
  info: [C.inkSoft, C.ink, 'information-circle'],
};

export function DialogHost() {
  const [d, setD] = useState(null);
  useEffect(() => {
    host = setD;
    return () => {
      host = null;
    };
  }, []);
  if (!d) return null;

  const cancel = d.buttons.find((b) => b.style === 'cancel');
  const close = () => setD(null);
  const press = (b) => {
    setD(null);
    if (b.onPress) b.onPress();
  };
  const tone = d.tone || (d.buttons.some((b) => b.style === 'destructive') ? 'warn' : null);
  const T = tone ? TONES[tone] || TONES.info : null;
  const icon = d.icon || (T ? T[2] : null);
  const ordered = d.buttons.length > 2 ? [...d.buttons.filter((b) => b.style !== 'cancel'), ...d.buttons.filter((b) => b.style === 'cancel')] : d.buttons;
  const stacked = d.buttons.length > 2;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => (cancel ? press(cancel) : close())}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => (cancel ? press(cancel) : d.buttons.length === 1 ? close() : null)} />
        <View style={s.dialog} testID="dialog" accessibilityViewIsModal>
          {!!icon && (
            <View style={[s.dialogIcon, { backgroundColor: T ? T[0] : C.inkSoft }]}>
              <Icon name={icon} size={26} color={T ? T[1] : C.ink} />
            </View>
          )}
          <Text style={s.dialogTitle}>{d.title}</Text>
          {!!d.message && <Text style={s.dialogMsg}>{d.message}</Text>}
          <View style={[s.dialogBtns, stacked && { flexDirection: 'column' }]}>
            {ordered.map((b, i) => {
              const kind = b.style === 'cancel' ? 'soft' : b.style === 'destructive' ? 'dangerSolid' : 'ink';
              return <Btn key={i} title={b.text} kind={kind} onPress={() => press(b)} style={[s.dialogBtn, !stacked && { flex: 1 }, stacked && i > 0 && { marginTop: 8 }, !stacked && i > 0 && { marginLeft: 8 }]} />;
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------- lembar bawah + pengatur waktu

export function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal transparent visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={[s.backdrop, { justifyContent: 'flex-end', padding: 0 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tutup" />
        <View style={s.sheet} testID="sheet">
          <View style={s.grabber} />
          <Text style={s.sheetTitle}>{title}</Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const two = (n) => String(n).padStart(2, '0');
const PRESETS = [0, 180, 240, 330];

// Atur jam (00-12) dan menit (00-59) bebas. Ketik langsung atau pakai tombol panah.
export function TimeSheet({ visible, valueMin, onSave, onClose }) {
  const [h, setH] = useState('00');
  const [m, setM] = useState('00');
  const wasOpen = useRef(false);
  useEffect(() => {
    if (visible && !wasOpen.current) {
      setH(two(Math.floor(valueMin / 60)));
      setM(two(valueMin % 60));
    }
    wasOpen.current = visible;
  }, [visible, valueMin]);

  const hh = Math.min(12, parseInt(h, 10) || 0);
  const mm = Math.min(59, parseInt(m, 10) || 0);
  const total = Math.min(MAX_DAY_START, hh * 60 + mm);
  const set = (t) => {
    setH(two(Math.floor(t / 60)));
    setM(two(t % 60));
  };
  const bumpH = (d) => {
    let nh = hh + d;
    if (nh > 12) nh = 0;
    if (nh < 0) nh = 12;
    set(nh * 60 + (nh === 12 ? 0 : mm));
  };
  const bumpM = (d) => set(Math.min(MAX_DAY_START, Math.max(0, hh * 60 + (((mm + d) % 60) + 60) % 60)));
  const digits = (v, set1) => set1(v.replace(/[^0-9]/g, '').slice(0, 2));

  return (
    <Sheet visible={visible} onClose={onClose} title="Hari baru dimulai jam">
      <View style={s.timeRow}>
        <View style={s.timeCol}>
          <IconBtn name="chevron-up" color={C.ink} label="Jam naik" onPress={() => bumpH(1)} />
          <TextInput accessibilityLabel="Jam" style={s.timeDigit} value={h} keyboardType="number-pad" maxLength={2} selectTextOnFocus onChangeText={(v) => digits(v, setH)} onBlur={() => set(total)} />
          <IconBtn name="chevron-down" color={C.ink} label="Jam turun" onPress={() => bumpH(-1)} />
        </View>
        <Text style={s.timeColon}>:</Text>
        <View style={s.timeCol}>
          <IconBtn name="chevron-up" color={C.ink} label="Menit naik" onPress={() => bumpM(5)} />
          <TextInput accessibilityLabel="Menit" style={s.timeDigit} value={m} keyboardType="number-pad" maxLength={2} selectTextOnFocus onChangeText={(v) => digits(v, setM)} onBlur={() => set(total)} />
          <IconBtn name="chevron-down" color={C.ink} label="Menit turun" onPress={() => bumpM(-5)} />
        </View>
      </View>
      <View style={s.presets}>
        {PRESETS.map((p) => (
          <TouchableOpacity key={p} accessibilityRole="button" onPress={() => set(p)} style={[s.preset, p === total && s.presetOn]}>
            <Text style={[s.presetText, p === total && { color: '#fff' }]}>{minToHHMM(p)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={[ui.sub, { textAlign: 'center', marginTop: 6, marginBottom: 14, minHeight: 36 }]}>
        {total === 0 ? 'Hari baru mulai tengah malam (bawaan).' : 'Penjualan sebelum jam ' + minToHHMM(total) + ' dihitung ke hari sebelumnya.'}
      </Text>
      <Btn title="Simpan" icon="checkmark" onPress={() => onSave(total)} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: R.ctl, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 40, borderRadius: 10, paddingHorizontal: 14 },
  btnText: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  input: { minWidth: 0, minHeight: 44, borderRadius: R.input, paddingHorizontal: 12, fontSize: 16, backgroundColor: C.fill, color: C.text, borderWidth: 1.5, borderColor: 'transparent' },
  focus: { borderColor: C.ink, backgroundColor: '#fff' },
  moneyBox: { minWidth: 0, minHeight: 44, borderRadius: R.input, backgroundColor: C.fill, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderWidth: 1.5, borderColor: 'transparent' },
  moneyPrefix: { fontSize: 15, fontWeight: '700', color: C.muted, marginRight: 8 },
  moneyInput: { flex: 1, minWidth: 0, fontSize: 18, color: C.text, paddingVertical: 8, ...money },
  moneyEmpty: { fontWeight: '400', fontSize: 16, letterSpacing: 0 },
  label: { fontSize: 13.5, fontWeight: '600', color: C.text, marginBottom: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 5, lineHeight: 17 },
  group: { backgroundColor: C.card, borderRadius: R.card, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: '#CDD1CB' },
  lrow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingVertical: 8, paddingHorizontal: 14 },
  lrowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  lrowTitle: { fontSize: 16, fontWeight: '600', color: C.text, letterSpacing: -0.2 },
  lrowValue: { fontSize: 16, color: C.muted, fontWeight: '600', ...{ fontVariant: ['tabular-nums'] } },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.muted, letterSpacing: 0.1 },
  step: { flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 8, marginHorizontal: 4 },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  stepNumText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  empty: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 16 },
  emptyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.inkSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  seg: { flexDirection: 'row', backgroundColor: '#E6E9E3', borderRadius: 11, padding: 3 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: '#fff', elevation: 2, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 15, fontWeight: '700', color: C.muted },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,24,17,0.5)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: '#fff', borderRadius: 22, paddingTop: 22, paddingHorizontal: 18, paddingBottom: 18, alignItems: 'center' },
  dialogIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  dialogTitle: { fontSize: 18, fontWeight: '700', color: C.text, textAlign: 'center', letterSpacing: -0.3 },
  dialogMsg: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  dialogBtns: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 18 },
  dialogBtn: { minHeight: 46 },
  sheet: { width: '100%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingBottom: 22, paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: '#D5D9D2', marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.text, textAlign: 'center', letterSpacing: -0.3, marginBottom: 6 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  timeCol: { alignItems: 'center' },
  timeDigit: { width: 92, height: 64, fontSize: 44, textAlign: 'center', color: C.ink, backgroundColor: C.fill, borderRadius: 14, ...money },
  timeColon: { fontSize: 40, fontWeight: '700', color: C.muted, marginHorizontal: 10, marginBottom: 4 },
  presets: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 },
  preset: { minHeight: 40, minWidth: 68, paddingHorizontal: 12, borderRadius: 20, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4, marginBottom: 6 },
  presetOn: { backgroundColor: C.ink },
  presetText: { color: C.ink, fontWeight: '700', fontSize: 14 },
});
