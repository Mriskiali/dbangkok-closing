import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, Pressable, ScrollView, Animated, StyleSheet, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { R, F, T, money, useTheme, useStyles, mkUi } from './theme.js';
import { Fruit } from './fruit.js';
import { glyphFor, groupDigits, initialOf, minToHHMM, MAX_DAY_START } from './format.js';
import { hap } from './haptics.js';

export function Icon({ name, size = 20, color, style }) {
  const { C } = useTheme();
  return <Ionicons name={name} size={size} color={color || C.text} style={style} />;
}

// Tombol ikon dengan area sentuh 44x44
export function IconBtn({ name, color, onPress, label, size = 22, style }) {
  const { C } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={label} activeOpacity={0.6} style={[{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name={name} size={size} color={color || C.muted} />
    </TouchableOpacity>
  );
}

// Menciut sedikit saat ditekan, seperti kartu di iOS
export function Press({ onPress, style, children, scaleTo = 0.96, disabled, hitSlop, label, haptic }) {
  const v = useState(() => new Animated.Value(1))[0];
  const to = (x) => Animated.spring(v, { toValue: x, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return (
    <Pressable
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={() => {
        if (haptic) hap.tap();
        if (onPress) onPress();
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- tombol

const kinds = (C) => ({
  primary: { box: { backgroundColor: C.mango }, text: { color: '#111A15' }, icon: '#111A15' },
  ink: { box: { backgroundColor: C.inkBg }, text: { color: C.onInk }, icon: C.onInk },
  outline: { box: { backgroundColor: C.inkSoft }, text: { color: C.ink }, icon: C.ink },
  soft: { box: { backgroundColor: C.fill }, text: { color: C.text }, icon: C.ink },
  danger: { box: { backgroundColor: C.chiliSoft }, text: { color: C.chili }, icon: C.chili },
  dangerSolid: { box: { backgroundColor: '#D7263D' }, text: { color: '#fff' }, icon: '#fff' },
});

const mkBtn = (C) =>
  StyleSheet.create({
    btn: { minHeight: 50, borderRadius: R.ctl, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    small: { minHeight: 40, borderRadius: 12, paddingHorizontal: 14 },
    text: { ...T.headline, fontFamily: F.b },
  });

export function Btn({ title, onPress, kind = 'primary', icon, disabled, style, small }) {
  const { C } = useTheme();
  const s = useStyles(mkBtn);
  const k = kinds(C)[kind] || kinds(C).primary;
  return (
    <TouchableOpacity
      activeOpacity={0.78}
      disabled={disabled}
      onPress={() => {
        if (kind === 'primary' || kind === 'ink') hap.tap();
        if (onPress) onPress();
      }}
      accessibilityRole="button"
      style={[s.btn, small && s.small, k.box, disabled && { opacity: 0.35 }, style]}
    >
      {!!icon && <Icon name={icon} size={small ? 18 : 20} color={k.icon} style={{ marginRight: 7 }} />}
      <Text style={[s.text, small && { fontSize: 15 }, k.text]}>{title}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------- input

const mkInput = (C) =>
  StyleSheet.create({
    input: { ...T.body, minWidth: 0, minHeight: 46, borderRadius: R.input, paddingHorizontal: 14, backgroundColor: C.fill, color: C.text, borderWidth: 1.5, borderColor: 'transparent' },
    focus: { borderColor: C.ink2, backgroundColor: C.card },
    moneyBox: { minWidth: 0, minHeight: 46, borderRadius: R.input, backgroundColor: C.fill, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderWidth: 1.5, borderColor: 'transparent' },
    prefix: { ...T.callout, fontFamily: F.b, color: C.muted, marginRight: 8 },
    moneyInput: { flex: 1, minWidth: 0, fontSize: 19, color: C.text, paddingVertical: 8, ...money },
    moneyEmpty: { fontFamily: F.r, fontSize: 16, letterSpacing: 0 },
    label: { ...T.callout, fontFamily: F.s, color: C.text, marginBottom: 7 },
    hint: { ...T.footnote, color: C.muted, marginTop: 6 },
  });

export function Input({ style, onFocus, onBlur, ...props }) {
  const { C } = useTheme();
  const s = useStyles(mkInput);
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
  const { C } = useTheme();
  const s = useStyles(mkInput);
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.moneyBox, focus && s.focus, style]}>
      <Text style={[s.prefix, large && { fontSize: 17 }]}>Rp</Text>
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
  const s = useStyles(mkInput);
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {!!label && <Text style={s.label}>{label}</Text>}
      {children}
      {!!hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

// ---------------------------------------------------------------- daftar ala iOS

const mkList = (C) =>
  StyleSheet.create({
    group: { backgroundColor: C.card, borderRadius: R.card, overflow: 'hidden' },
    sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.sep },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingVertical: 8, paddingHorizontal: 16 },
    icon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    title: { ...T.headline, fontFamily: F.m, color: C.text },
    value: { ...T.body, color: C.muted, fontVariant: ['tabular-nums'] },
  });

// Kartu berisi baris-baris yang dipisah garis tipis (garis mulai dari `inset`).
export function Group({ children, style, inset = 16 }) {
  const s = useStyles(mkList);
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
export function ListRow({ icon, tone = 'ink', title, sub, value, onPress, disabled, right }) {
  const { C } = useTheme();
  const s = useStyles(mkList);
  const ui = useStyles(mkUi);
  const T2 = { ink: [C.inkSoft, C.ink], red: [C.chiliSoft, C.chili], mango: [C.mangoSoft, C.mangoDeep], green: [C.guavaSoft, C.guava] }[tone] || [C.inkSoft, C.ink];
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap activeOpacity={0.6} onPress={onPress} disabled={disabled} accessibilityRole={onPress ? 'button' : undefined} style={[s.row, disabled && { opacity: 0.4 }]}>
      <View style={[s.icon, { backgroundColor: T2[0] }]}>
        <Icon name={icon} size={18} color={T2[1]} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.title, tone === 'red' && { color: C.chili }]}>{title}</Text>
        {!!sub && <Text style={ui.foot}>{sub}</Text>}
      </View>
      {!!value && <Text style={s.value}>{value}</Text>}
      {right || (onPress ? <Icon name="chevron-forward" size={16} color={C.faint} style={{ marginLeft: 6 }} /> : null)}
    </Wrap>
  );
}

// Sakelar ala iOS
export function Toggle({ value, onChange, label }) {
  const { C } = useTheme();
  const v = useState(() => new Animated.Value(value ? 1 : 0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 30, bounciness: 4 }).start();
  }, [value, v]);
  const bg = v.interpolate({ inputRange: [0, 1], outputRange: [C.dark ? '#3A4741' : '#D5D9D2', C.guava] });
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [2, 22] });
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: !!value }}
      onPress={() => {
        hap.select();
        onChange(!value);
      }}
      hitSlop={8}
    >
      <Animated.View style={{ width: 51, height: 31, borderRadius: 16, backgroundColor: bg, justifyContent: 'center' }}>
        <Animated.View style={{ width: 27, height: 27, borderRadius: 14, backgroundColor: '#fff', transform: [{ translateX: x }], elevation: 2, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } }} />
      </Animated.View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- bagian lain

const PASTEL_L = ['#FFF1C9', '#DDF3E4', '#E4EEFB', '#FCE4EC', '#EFE6FA', '#FFE8D6'];
const PASTEL_D = ['#3A3015', '#173222', '#1B2A3D', '#3A1D28', '#2B2240', '#3B2A1A'];

export function Avatar({ name, size = 44, bg }) {
  const { C } = useTheme();
  const g = glyphFor(name);
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const pal = C.dark ? PASTEL_D : PASTEL_L;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg || pal[h % pal.length], alignItems: 'center', justifyContent: 'center' }}>
      {g ? <Fruit kind={g} size={size * 0.68} /> : <Text style={{ fontSize: size * 0.4, fontFamily: F.x, color: C.ink }}>{initialOf(name)}</Text>}
    </View>
  );
}

const mkMisc = (C) =>
  StyleSheet.create({
    stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.inkBg, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
    stepDone: { backgroundColor: C.guava },
    stepNumText: { color: '#fff', fontFamily: F.b, fontSize: 13 },
    section: { ...T.footnote, fontFamily: F.s, color: C.muted, letterSpacing: 0.1 },
    emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.inkSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    seg: { flexDirection: 'row', backgroundColor: C.segTrack, borderRadius: 12, padding: 3 },
    segItem: { flex: 1, minHeight: 40, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: C.segThumb, elevation: 2, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
    segText: { ...T.callout, fontFamily: F.s, color: C.muted },
    titleBig: { ...T.largeTitle, color: C.text },
  });

// Judul langkah bernomor (dipakai di Closing karena memang berurutan)
export function Step({ n, title, hint, done }) {
  const s = useStyles(mkMisc);
  const ui = useStyles(mkUi);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10, marginHorizontal: 4 }}>
      <View style={[s.stepNum, done && s.stepDone]}>
        {done ? <Icon name="checkmark" size={15} color="#fff" /> : <Text style={s.stepNumText}>{n}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={ui.title}>{title}</Text>
        {!!hint && <Text style={ui.foot}>{hint}</Text>}
      </View>
    </View>
  );
}

export function SectionTitle({ title, hint, style }) {
  const s = useStyles(mkMisc);
  const ui = useStyles(mkUi);
  return (
    <View style={[{ marginTop: 22, marginBottom: 8, marginHorizontal: 4 }, style]}>
      <Text style={s.section}>{title}</Text>
      {!!hint && <Text style={[ui.foot, { marginTop: 2 }]}>{hint}</Text>}
    </View>
  );
}

// Judul besar di atas tiap layar
export function ScreenTitle({ title, subtitle, right }) {
  const s = useStyles(mkMisc);
  const ui = useStyles(mkUi);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingTop: 6, paddingBottom: 14, paddingHorizontal: 4 }}>
      <View style={{ flex: 1 }}>
        <Text style={s.titleBig} accessibilityRole="header">
          {title}
        </Text>
        {!!subtitle && (
          <Text style={ui.sub} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {right || null}
    </View>
  );
}

export function Empty({ icon, title, text, action }) {
  const s = useStyles(mkMisc);
  const ui = useStyles(mkUi);
  return (
    <View style={{ alignItems: 'center', paddingVertical: 22, paddingHorizontal: 16 }}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={28} color={useTheme().C.ink2} />
      </View>
      <Text style={[ui.title, { textAlign: 'center' }]}>{title}</Text>
      {!!text && <Text style={[ui.sub, { textAlign: 'center', marginTop: 4, maxWidth: 290 }]}>{text}</Text>}
      {!!action && <View style={{ marginTop: 14 }}>{action}</View>}
    </View>
  );
}

// Kontrol segmen ala iOS: jalur abu-abu dengan "kapsul" untuk pilihan aktif.
export function Seg({ options, value, onChange }) {
  const { C } = useTheme();
  const s = useStyles(mkMisc);
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <TouchableOpacity
            key={o.key}
            activeOpacity={0.8}
            accessibilityRole="button"
            style={[s.segItem, on && s.segOn]}
            onPress={() => {
              if (!on) hap.select();
              onChange(o.key);
            }}
          >
            {!!o.icon && <Icon name={o.icon} size={16} color={on ? C.ink : C.muted} style={{ marginRight: 6 }} />}
            <Text style={[s.segText, on && { color: C.text }]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const Money = ({ children, style }) => <Text style={[money, style]}>{children}</Text>;

// ---------------------------------------------------------------- pop-up (pengganti Alert bawaan)

let host = null;

// Dipakai seperti Alert.alert(judul, pesan, tombol), ditambah opts { icon, tone: 'good' | 'warn' | 'bad' | 'info' }.
export function alert(title, message, buttons, opts) {
  const b = buttons && buttons.length ? buttons : [{ text: 'OK' }];
  if (host) host({ title, message, buttons: b, ...(opts || {}) });
}

const mkDialog = (C) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: C.backdrop, alignItems: 'center', justifyContent: 'center', padding: 28 },
    dialog: { width: '100%', maxWidth: 340, backgroundColor: C.card, borderRadius: 26, paddingTop: 24, paddingHorizontal: 18, paddingBottom: 18, alignItems: 'center' },
    icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    title: { ...T.title, color: C.text, textAlign: 'center' },
    msg: { ...T.subhead, fontSize: 14.5, color: C.muted, textAlign: 'center', marginTop: 6 },
    btns: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 20 },
  });

export function DialogHost() {
  const { C } = useTheme();
  const s = useStyles(mkDialog);
  const [d, setD] = useState(null);
  const pop = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    host = setD;
    return () => {
      host = null;
    };
  }, []);
  useEffect(() => {
    if (d) {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 8 }).start();
    }
  }, [d, pop]);
  if (!d) return null;

  const TONES = {
    good: [C.guavaSoft, C.guava, 'checkmark-circle'],
    warn: [C.mangoSoft, C.mangoDeep, 'alert-circle'],
    bad: [C.chiliSoft, C.chili, 'alert-circle'],
    info: [C.inkSoft, C.ink, 'information-circle'],
  };
  const cancel = d.buttons.find((b) => b.style === 'cancel');
  const close = () => setD(null);
  const press = (b) => {
    setD(null);
    if (b.onPress) b.onPress();
  };
  const tone = d.tone || (d.buttons.some((b) => b.style === 'destructive') ? 'warn' : null);
  const T2 = tone ? TONES[tone] || TONES.info : null;
  const icon = d.icon || (T2 ? T2[2] : null);
  const stacked = d.buttons.length > 2;
  const ordered = stacked ? [...d.buttons.filter((b) => b.style !== 'cancel'), ...d.buttons.filter((b) => b.style === 'cancel')] : d.buttons;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => (cancel ? press(cancel) : close())}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => (cancel ? press(cancel) : d.buttons.length === 1 ? close() : null)} />
        <Animated.View style={[s.dialog, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]} testID="dialog" accessibilityViewIsModal>
          {!!icon && (
            <View style={[s.icon, { backgroundColor: T2 ? T2[0] : C.inkSoft }]}>
              <Icon name={icon} size={28} color={T2 ? T2[1] : C.ink} />
            </View>
          )}
          <Text style={s.title}>{d.title}</Text>
          {!!d.message && <Text style={s.msg}>{d.message}</Text>}
          <View style={[s.btns, stacked && { flexDirection: 'column' }]}>
            {ordered.map((b, i) => {
              const kind = b.style === 'cancel' ? 'soft' : b.style === 'destructive' ? 'dangerSolid' : 'ink';
              return <Btn key={i} title={b.text} kind={kind} onPress={() => press(b)} style={[{ minHeight: 48 }, !stacked && { flex: 1 }, stacked && i > 0 && { marginTop: 8 }, !stacked && i > 0 && { marginLeft: 8 }]} />;
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------- lembar bawah

const mkSheet = (C) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: C.backdrop, justifyContent: 'flex-end' },
    sheet: { width: '100%', backgroundColor: C.card, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: 18, paddingBottom: 20, paddingTop: 8 },
    grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.sep, marginBottom: 12 },
    title: { ...T.title, color: C.text, textAlign: 'center', marginBottom: 8 },
  });

export function Sheet({ visible, onClose, title, children }) {
  const s = useStyles(mkSheet);
  const { height } = useWindowDimensions();
  return (
    <Modal transparent visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tutup" />
        <View style={[s.sheet, { maxHeight: height * 0.94 }]} testID="sheet">
          <View style={s.grabber} />
          {!!title && <Text style={s.title}>{title}</Text>}
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------- keypad angka (pengganti keyboard Android)

const mkKeypad = (C) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
    cell: { width: '33.333%', padding: 4 },
    key: { height: 54, borderRadius: 15, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
    keyText: { fontSize: 25, color: C.text, ...money, fontFamily: F.s, letterSpacing: -0.5 },
  });

export function Keypad({ value, onChange, max = 9 }) {
  const { C } = useTheme();
  const s = useStyles(mkKeypad);
  const add = (d) => {
    hap.tap();
    const nv = (value + d).replace(/^0+(?=\d)/, '');
    if (nv.length <= max) onChange(nv === '0' ? '' : nv);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];
  return (
    <View style={s.grid}>
      {keys.map((k) => (
        <View key={k} style={s.cell}>
          {k === 'del' ? (
            <Press
              label="Hapus angka"
              scaleTo={0.93}
              onPress={() => {
                hap.tap();
                onChange(value.slice(0, -1));
              }}
              style={s.key}
            >
              <Icon name="backspace-outline" size={26} color={C.text} />
            </Press>
          ) : (
            <Press label={k} scaleTo={0.93} onPress={() => add(k)} style={s.key}>
              <Text style={s.keyText}>{k}</Text>
            </Press>
          )}
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- pengatur waktu

const mkTime = (C) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
    col: { alignItems: 'center' },
    digit: { width: 96, height: 68, fontSize: 46, textAlign: 'center', color: C.ink, backgroundColor: C.fill, borderRadius: 18, ...money },
    colon: { fontSize: 40, fontFamily: F.b, color: C.muted, marginHorizontal: 10, marginBottom: 4 },
    presets: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 },
    preset: { minHeight: 40, minWidth: 70, paddingHorizontal: 12, borderRadius: 20, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4, marginBottom: 6 },
    presetOn: { backgroundColor: C.inkBg },
    presetText: { ...T.callout, fontFamily: F.b, color: C.ink },
  });

const two = (n) => String(n).padStart(2, '0');
const PRESETS = [0, 180, 240, 330];

// Atur jam (00-23) dan menit (00-59) bebas. Ketik langsung atau pakai tombol panah.
export function TimeSheet({ visible, valueMin, onSave, onClose }) {
  const { C } = useTheme();
  const s = useStyles(mkTime);
  const ui = useStyles(mkUi);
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

  const hh = Math.min(23, parseInt(h, 10) || 0);
  const mm = Math.min(59, parseInt(m, 10) || 0);
  const total = Math.min(MAX_DAY_START, hh * 60 + mm);
  const set = (t) => {
    setH(two(Math.floor(t / 60)));
    setM(two(t % 60));
  };
  const bumpH = (d) => {
    let nh = hh + d;
    if (nh > 23) nh = 0;
    if (nh < 0) nh = 23;
    hap.select();
    set(nh * 60 + mm);
  };
  const bumpM = (d) => {
    hap.select();
    set(hh * 60 + (((mm + d) % 60) + 60) % 60);
  };
  const digits = (v, set1) => set1(v.replace(/[^0-9]/g, '').slice(0, 2));

  return (
    <Sheet visible={visible} onClose={onClose} title="Hari baru dimulai jam">
      <View style={s.row}>
        <View style={s.col}>
          <IconBtn name="chevron-up" color={C.ink} label="Jam naik" onPress={() => bumpH(1)} />
          <TextInput accessibilityLabel="Jam" style={s.digit} value={h} keyboardType="number-pad" maxLength={2} selectTextOnFocus onChangeText={(v) => digits(v, setH)} onBlur={() => set(total)} />
          <IconBtn name="chevron-down" color={C.ink} label="Jam turun" onPress={() => bumpH(-1)} />
        </View>
        <Text style={s.colon}>:</Text>
        <View style={s.col}>
          <IconBtn name="chevron-up" color={C.ink} label="Menit naik" onPress={() => bumpM(5)} />
          <TextInput accessibilityLabel="Menit" style={s.digit} value={m} keyboardType="number-pad" maxLength={2} selectTextOnFocus onChangeText={(v) => digits(v, setM)} onBlur={() => set(total)} />
          <IconBtn name="chevron-down" color={C.ink} label="Menit turun" onPress={() => bumpM(-5)} />
        </View>
      </View>
      <View style={s.presets}>
        {PRESETS.map((p) => (
          <TouchableOpacity key={p} accessibilityRole="button" onPress={() => set(p)} style={[s.preset, p === total && s.presetOn]}>
            <Text style={[s.presetText, p === total && { color: C.onInk }]}>{minToHHMM(p)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={[ui.sub, { textAlign: 'center', marginTop: 6, marginBottom: 16, minHeight: 38 }]}>
        {total === 0 ? 'Hari baru mulai tengah malam (bawaan).' : 'Penjualan sebelum jam ' + minToHHMM(total) + ' dihitung ke hari sebelumnya.'}
      </Text>
      <Btn title="Simpan" icon="checkmark" onPress={() => onSave(total)} />
    </Sheet>
  );
}
