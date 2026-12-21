import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { monthReport } from '../db.js';
import { rp, monthKey, prettyMonth, shiftMonth, shortDate } from '../format.js';
import { C, ui } from '../theme.js';

export default function Laporan({ db, rev, openDay }) {
  const nowKey = monthKey(new Date());
  const [ym, setYm] = useState(nowKey);
  const [r, setR] = useState({ days: [], top: [], n: 0, omzet: 0, keluar: 0 });

  useEffect(() => {
    let alive = true;
    monthReport(db, ym).then((x) => alive && setR(x)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, ym]);

  const bersih = r.omzet - r.keluar;
  const avg = r.days.filter((d) => d.n > 0).length ? Math.round(r.omzet / r.days.filter((d) => d.n > 0).length) : 0;

  return (
    <ScrollView contentContainerStyle={ui.pad}>
      <View style={s.nav}>
        <TouchableOpacity style={s.navBtn} onPress={() => setYm(shiftMonth(ym, -1))}>
          <Text style={s.navText}>◀</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => setYm(nowKey)}>
          <Text style={s.navTitle}>{prettyMonth(ym)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, ym >= nowKey && { opacity: 0.25 }]} onPress={() => ym < nowKey && setYm(shiftMonth(ym, 1))}>
          <Text style={s.navText}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={s.big}>
        <Text style={s.bigLabel}>OMZET BULANAN</Text>
        <Text style={s.bigValue}>{rp(r.omzet)}</Text>
        <Text style={s.bigSub}>{r.n} transaksi • rata-rata {rp(avg)} per hari jualan</Text>
      </View>

      <View style={ui.row}>
        <View style={[s.mini, { marginRight: 6 }]}>
          <Text style={s.miniLabel}>Pengeluaran</Text>
          <Text style={s.miniValue}>{rp(r.keluar)}</Text>
        </View>
        <View style={[s.mini, { marginLeft: 6 }]}>
          <Text style={s.miniLabel}>Bersih</Text>
          <Text style={[s.miniValue, { color: bersih >= 0 ? C.ok : C.danger }]}>{rp(bersih)}</Text>
        </View>
      </View>

      <Text style={ui.section}>Item terlaris</Text>
      <View style={ui.card}>
        {r.top.length === 0 && <Text style={ui.empty}>Belum ada penjualan di bulan ini.</Text>}
        {r.top.map((t, i) => (
          <View key={t.name} style={ui.lineRow}>
            <Text style={{ width: 24, color: C.muted, fontWeight: '700' }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontSize: 15, color: C.text }}>
              {t.name} <Text style={{ color: C.muted }}>x{t.qty}</Text>
            </Text>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{rp(t.sum)}</Text>
          </View>
        ))}
      </View>

      <Text style={ui.section}>Per hari (ketuk untuk buka closing)</Text>
      <View style={ui.card}>
        {r.days.length === 0 && <Text style={ui.empty}>Belum ada data.</Text>}
        {r.days.map((d) => (
          <TouchableOpacity key={d.date} style={s.dayRow} onPress={() => openDay(d.date)}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: C.text }}>{shortDate(d.date)}</Text>
              <Text style={{ fontSize: 12, color: C.muted }}>
                {d.n} transaksi{d.keluar ? ' • keluar ' + rp(d.keluar) : ''}
              </Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: C.text }}>{rp(d.omzet)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 8, marginBottom: 12 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 18, color: C.primary },
  navTitle: { textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.text },
  big: { backgroundColor: C.primary, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 12 },
  bigLabel: { color: '#C3F0CC', fontWeight: '800', letterSpacing: 1 },
  bigValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginVertical: 4 },
  bigSub: { color: '#E3F4E7', fontSize: 12, textAlign: 'center' },
  mini: { flex: 1, backgroundColor: C.card, borderRadius: 12, padding: 12 },
  miniLabel: { color: C.muted, fontSize: 13 },
  miniValue: { fontSize: 17, fontWeight: '800', marginTop: 2, color: C.text },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
});
