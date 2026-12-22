import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { monthReport } from '../db.js';
import { rp, pad, prettyMonth, shiftMonth, shortDate, compactRp, niceMax } from '../format.js';
import { C, R, ui, money } from '../theme.js';
import { Icon, Btn, Empty, SectionTitle, Avatar, Group } from '../components.js';

const PLOT_H = 124;

export default function Laporan({ db, rev, todayKey, openDay, goKasir }) {
  const nowKey = todayKey.slice(0, 7);
  const [ym, setYm] = useState(nowKey);
  const [sel, setSel] = useState(null);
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
    const d = byDate[k];
    return { k, day: i + 1, omzet: d ? d.omzet : 0, n: d ? d.n : 0 };
  });
  const maxOmzet = Math.max(0, ...series.map((x) => x.omzet));
  const top = niceMax(maxOmzet);
  const maxQty = Math.max(1, ...r.top.map((t) => t.qty));
  const bersih = r.omzet - r.keluar;
  const sellingDays = series.filter((d) => d.omzet > 0).length;
  const avg = sellingDays ? Math.round(r.omzet / sellingDays) : 0;
  const empty = r.days.length === 0;

  // Hari terpilih: yang diketuk, atau hari terakhir yang ada penjualan
  const lastSale = [...series].reverse().find((x) => x.omzet > 0);
  const selKey = sel && sel.startsWith(ym) ? sel : lastSale ? lastSale.k : null;
  const picked = series.find((x) => x.k === selKey) || null;
  const xLabels = [1, 8, 15, 22, dim].filter((v, i, a) => a.indexOf(v) === i && (v === dim || dim - v >= 3));

  return (
    <ScrollView contentContainerStyle={ui.pad}>
      <View style={s.nav}>
        <TouchableOpacity style={s.navBtn} onPress={() => setYm(shiftMonth(ym, -1))} accessibilityLabel="Bulan sebelumnya" hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
          <Icon name="chevron-back" size={22} color={C.ink} />
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => setYm(nowKey)}>
          <Text style={s.navTitle}>{prettyMonth(ym)}</Text>
          {ym !== nowKey && <Text style={s.navBack}>Kembali ke bulan ini</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, ym >= nowKey && { opacity: 0.25 }]} disabled={ym >= nowKey} onPress={() => setYm(shiftMonth(ym, 1))} accessibilityLabel="Bulan berikutnya" hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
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

          <View style={[ui.row, { marginTop: 8 }]}>
            <View style={[s.stat, { marginRight: 4 }]}>
              <Text style={s.statLabel}>Pengeluaran</Text>
              <Text style={s.statValue}>{rp(r.keluar)}</Text>
            </View>
            <View style={[s.stat, { marginLeft: 4 }]}>
              <Text style={s.statLabel}>Pendapatan bersih</Text>
              <Text style={[s.statValue, { color: bersih >= 0 ? C.guava : C.chili }]}>{rp(bersih)}</Text>
            </View>
          </View>

          <SectionTitle title="Omzet per hari" />
          <View style={ui.card}>
            <View style={[ui.row, { marginBottom: 12 }]}>
              <View style={{ flex: 1 }}>
                <Text style={ui.sub}>{picked ? shortDate(picked.k) : ''}</Text>
                <Text style={s.pickValue}>{picked ? rp(picked.omzet) : rp(0)}</Text>
                <Text style={ui.sub}>{picked && picked.n > 0 ? picked.n + ' transaksi' : 'Tidak ada penjualan'}</Text>
              </View>
              {!!picked && picked.omzet > 0 && <Btn small kind="outline" title="Buka closing" icon="receipt-outline" onPress={() => openDay(picked.k)} />}
            </View>

            <View style={{ height: PLOT_H }}>
              {[1, 0.5, 0].map((f) => (
                <View key={f} style={[s.grid, { bottom: f * PLOT_H - (f === 1 ? 1 : 0) }]}>
                  <Text style={s.axis}>{compactRp(top * f)}</Text>
                  <View style={s.gridLine} />
                </View>
              ))}
              {avg > 0 && (
                <View style={[s.avg, { bottom: Math.min(PLOT_H, (avg / top) * PLOT_H) }]} pointerEvents="none">
                  <View style={s.avgLine} />
                </View>
              )}
              <View style={s.bars}>
                {series.map((x) => {
                  const on = x.k === selKey;
                  const h = x.omzet > 0 ? Math.max(5, Math.round((x.omzet / top) * PLOT_H)) : 0;
                  return (
                    <TouchableOpacity key={x.k} activeOpacity={0.7} onPress={() => setSel(x.k)} accessibilityLabel={shortDate(x.k) + ', ' + rp(x.omzet)} style={[s.slot, on && s.slotOn]}>
                      <View style={[s.bar, { height: h || 2 }, x.omzet > 0 ? { backgroundColor: on ? C.ink : x.k === todayKey ? C.ink2 : '#9CC7B0' } : { backgroundColor: C.line }]} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            <View style={s.xRow}>
              <View style={{ width: 34 }} />
              <View style={{ flex: 1, flexDirection: 'row' }}>
                {series.map((x) => (
                  <View key={x.k} style={{ flex: 1, alignItems: 'center' }}>
                    {xLabels.includes(x.day) ? <Text style={s.xText}>{x.day}</Text> : null}
                  </View>
                ))}
              </View>
            </View>
            {avg > 0 && (
              <View style={[ui.row, { marginTop: 8 }]}>
                <View style={s.legendLine} />
                <Text style={ui.sub}>Rata-rata per hari jualan {rp(avg)}</Text>
              </View>
            )}
          </View>

          <SectionTitle title="Menu terlaris" />
          <Group inset={64}>
            {r.top.map((t) => (
              <View key={t.name} style={s.topRow}>
                <Avatar name={t.name} size={38} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={ui.row}>
                    <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: C.text }}>{t.name}</Text>
                    <Text style={s.sum}>{rp(t.sum)}</Text>
                  </View>
                  <View style={s.track}>
                    <View style={[s.fill, { width: Math.max(4, Math.round((t.qty / maxQty) * 100)) + '%' }]} />
                  </View>
                  <Text style={[ui.sub, { fontSize: 12.5 }]}>{t.qty} terjual</Text>
                </View>
              </View>
            ))}
          </Group>

          <SectionTitle title="Per hari" />
          <Group>
            {r.days.map((d) => (
              <TouchableOpacity key={d.date} style={s.dayRow} onPress={() => openDay(d.date)} activeOpacity={0.6} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: C.text }}>{shortDate(d.date)}</Text>
                  <Text style={[ui.sub, { fontSize: 12.5 }]}>
                    {d.n} transaksi{d.keluar ? ', keluar ' + rp(d.keluar) : ''}
                  </Text>
                </View>
                <Text style={s.sum}>{rp(d.omzet)}</Text>
                <Icon name="chevron-forward" size={16} color={C.faint} style={{ marginLeft: 6 }} />
              </TouchableOpacity>
            ))}
          </Group>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: R.card, paddingVertical: 2, paddingHorizontal: 2, marginBottom: 10 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 16, fontWeight: '700', color: C.text, letterSpacing: -0.3 },
  navBack: { fontSize: 12, fontWeight: '700', color: C.mangoDeep, marginTop: 1 },
  hero: { backgroundColor: C.ink, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14 },
  heroLabel: { color: '#9FD3B8', fontSize: 13, fontWeight: '600' },
  heroValue: { color: C.mango, fontSize: 38, lineHeight: 44, ...money },
  heroSub: { color: '#CFE8DB', fontSize: 13 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: R.card, padding: 12 },
  statLabel: { fontSize: 12.5, color: C.muted, fontWeight: '600' },
  statValue: { fontSize: 20, color: C.text, marginTop: 2, ...money },
  pickValue: { fontSize: 26, lineHeight: 32, color: C.ink, ...money },
  grid: { position: 'absolute', left: 0, right: 0, height: 14, flexDirection: 'row', alignItems: 'center', marginBottom: -7 },
  axis: { width: 34, fontSize: 11, color: C.faint, fontWeight: '600' },
  gridLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#CDD1CB' },
  avg: { position: 'absolute', left: 34, right: 0, height: 0 },
  avgLine: { height: 1.5, backgroundColor: C.mango, opacity: 0.9 },
  bars: { position: 'absolute', left: 34, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, height: PLOT_H, justifyContent: 'flex-end', alignItems: 'center', borderRadius: 6 },
  slotOn: { backgroundColor: C.inkSoft },
  bar: { width: '58%', maxWidth: 12, minWidth: 3, borderTopLeftRadius: 4, borderTopRightRadius: 4, borderRadius: 1 },
  xRow: { flexDirection: 'row', marginTop: 4, height: 16 },
  xText: { fontSize: 11, color: C.muted, fontWeight: '600', width: 24, textAlign: 'center' },
  legendLine: { width: 16, height: 2, borderRadius: 1, backgroundColor: C.mango, marginRight: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, marginTop: 6, marginBottom: 4, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.mango },
  dayRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 8, paddingHorizontal: 14 },
  sum: { fontSize: 16, color: C.text, ...money },
});
