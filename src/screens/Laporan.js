import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { monthReport } from '../db.js';
import { rp, pad, monthKey, prettyMonth, shiftMonth, shortDate, dateKey } from '../format.js';
import { C, ui, money } from '../theme.js';
import { Icon, Btn, Empty, SectionTitle, Avatar } from '../components.js';

export default function Laporan({ db, rev, openDay, goKasir }) {
  const nowKey = monthKey(new Date());
  const todayKey = dateKey(new Date());
  const [ym, setYm] = useState(nowKey);
  const [r, setR] = useState({ days: [], top: [], n: 0, omzet: 0, keluar: 0 });

  useEffect(() => {
    let alive = true;
    monthReport(db, ym).then((x) => alive && setR(x)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, ym]);

  const [y, m] = ym.split('-').map(Number);
  const dim = new Date(y, m, 0).getDate();
  const byDate = {};
  r.days.forEach((d) => (byDate[d.date] = d));
  const series = Array.from({ length: dim }, (_, i) => {
    const k = ym + '-' + pad(i + 1);
    return { k, day: i + 1, omzet: byDate[k] ? byDate[k].omzet : 0 };
  });
  const max = Math.max(1, ...series.map((x) => x.omzet));
  const maxQty = Math.max(1, ...r.top.map((t) => t.qty));
  const bersih = r.omzet - r.keluar;
  const sellingDays = r.days.filter((d) => d.n > 0).length;
  const avg = sellingDays ? Math.round(r.omzet / sellingDays) : 0;
  const empty = r.days.length === 0;

  return (
    <ScrollView contentContainerStyle={ui.pad}>
      <View style={s.nav}>
        <TouchableOpacity style={s.navBtn} onPress={() => setYm(shiftMonth(ym, -1))} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <Icon name="chevron-back" size={22} color={C.ink} />
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => setYm(nowKey)}>
          <Text style={s.navTitle}>{prettyMonth(ym)}</Text>
          {ym !== nowKey && <Text style={s.navBack}>Kembali ke bulan ini</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, ym >= nowKey && { opacity: 0.25 }]} disabled={ym >= nowKey} onPress={() => setYm(shiftMonth(ym, 1))} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <Icon name="chevron-forward" size={22} color={C.ink} />
        </TouchableOpacity>
      </View>

      {empty ? (
        <View style={ui.card}>
          <Empty
            icon="bar-chart-outline"
            title="Belum ada data bulan ini"
            text="Laporan terisi otomatis dari penjualan dan pengeluaran yang dicatat."
            action={ym === nowKey && goKasir ? <Btn title="Mulai jualan" icon="cart-outline" onPress={goKasir} /> : null}
          />
        </View>
      ) : (
        <>
          <View style={s.hero}>
            <Text style={s.heroLabel}>Omzet</Text>
            <Text style={s.heroValue}>{rp(r.omzet)}</Text>
            <Text style={s.heroSub}>
              {r.n} transaksi, rata-rata {rp(avg)} per hari jualan
            </Text>
          </View>

          <View style={[ui.row, { marginTop: 10 }]}>
            <View style={[s.stat, { marginRight: 5 }]}>
              <Text style={s.statLabel}>Pengeluaran</Text>
              <Text style={s.statValue}>{rp(r.keluar)}</Text>
            </View>
            <View style={[s.stat, { marginLeft: 5 }]}>
              <Text style={s.statLabel}>Pendapatan bersih</Text>
              <Text style={[s.statValue, { color: bersih >= 0 ? C.guava : C.chili }]}>{rp(bersih)}</Text>
            </View>
          </View>

          <SectionTitle title="Omzet per hari" hint="Ketuk batang untuk membuka closing hari itu" />
          <View style={ui.card}>
            <View style={s.chart}>
              {series.map((x) => (
                <TouchableOpacity
                  key={x.k}
                  disabled={!x.omzet}
                  onPress={() => openDay(x.k)}
                  style={s.barSlot}
                  hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
                >
                  <View style={[s.bar, { height: Math.max(3, Math.round((x.omzet / max) * 100)), backgroundColor: x.k === todayKey ? C.ink : x.omzet ? C.mango : C.line }]} />
                </TouchableOpacity>
              ))}
            </View>
            <View style={[ui.row, { justifyContent: 'space-between', marginTop: 6 }]}>
              <Text style={ui.sub}>1</Text>
              <Text style={ui.sub}>tertinggi {rp(max === 1 ? 0 : max)}</Text>
              <Text style={ui.sub}>{dim}</Text>
            </View>
          </View>

          <SectionTitle title="Menu terlaris" />
          <View style={ui.card}>
            {r.top.map((t, i) => (
              <View key={t.name}>
                {i > 0 && <View style={ui.divider} />}
                <View style={ui.row}>
                  <Avatar name={t.name} size={38} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <View style={ui.row}>
                      <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: C.text }}>{t.name}</Text>
                      <Text style={s.sum}>{rp(t.sum)}</Text>
                    </View>
                    <View style={s.track}>
                      <View style={[s.fill, { width: Math.max(4, Math.round((t.qty / maxQty) * 100)) + '%' }]} />
                    </View>
                    <Text style={ui.sub}>{t.qty} terjual</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <SectionTitle title="Per hari" />
          <View style={ui.card}>
            {r.days.map((d, i) => (
              <View key={d.date}>
                {i > 0 && <View style={ui.divider} />}
                <TouchableOpacity style={ui.row} onPress={() => openDay(d.date)} activeOpacity={0.7}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{shortDate(d.date)}</Text>
                    <Text style={ui.sub}>
                      {d.n} transaksi{d.keluar ? ', keluar ' + rp(d.keluar) : ''}
                    </Text>
                  </View>
                  <Text style={s.sum}>{rp(d.omzet)}</Text>
                  <Icon name="chevron-forward" size={18} color={C.faint} style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingVertical: 6, paddingHorizontal: 4, marginBottom: 12 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 16, fontWeight: '800', color: C.text },
  navBack: { fontSize: 12, fontWeight: '700', color: C.mangoDeep, marginTop: 2 },
  hero: { backgroundColor: C.ink, borderRadius: 20, padding: 18 },
  heroLabel: { color: '#A9D8BF', fontSize: 14, fontWeight: '700' },
  heroValue: { color: C.mango, fontSize: 44, lineHeight: 50, ...money },
  heroSub: { color: '#CFE8DB', fontSize: 14 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12 },
  statLabel: { fontSize: 13, color: C.muted, fontWeight: '600' },
  statValue: { fontSize: 22, color: C.text, marginTop: 2, ...money },
  chart: { height: 104, flexDirection: 'row', alignItems: 'flex-end' },
  barSlot: { flex: 1, height: 104, justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { borderRadius: 3, width: '100%' },
  track: { height: 8, borderRadius: 4, backgroundColor: C.paper, marginTop: 6, marginBottom: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.mango },
  sum: { fontSize: 17, color: C.text, ...money },
});
