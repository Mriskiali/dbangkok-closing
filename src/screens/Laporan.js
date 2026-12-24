import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, ScrollView, PanResponder, StyleSheet } from 'react-native';
import { rangeReport } from '../db.js';
import { rp, pad, prettyMonth, shiftMonth, shortDate, compactRp, niceMax, insights, monthTotals, lastDays, HARI } from '../format.js';
import { R, F, T, money, useTheme, useStyles, useSpace, mkUi } from '../theme.js';
import { hap } from '../haptics.js';
import { Icon, Btn, Empty, SectionTitle, Avatar, Group, Seg, ScreenTitle } from '../components.js';

const PLOT_H = 132;
const AXIS_W = 36;
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const RANGES = [
  { key: 'week', label: '7 hari' },
  { key: 'month', label: 'Bulan' },
  { key: 'year', label: 'Tahun' },
];

const mk = (C) =>
  StyleSheet.create({
    nav: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: R.card, padding: 2, marginTop: 12, marginBottom: 12 },
    navBtn: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
    navTitle: { ...T.headline, color: C.text },
    navBack: { ...T.footnote, fontFamily: F.b, color: C.mangoDeep, marginTop: 1 },
    hero: { backgroundColor: C.inkBg, borderRadius: R.card, paddingHorizontal: 18, paddingVertical: 16 },
    heroLabel: { ...T.footnote, fontFamily: F.s, color: C.heroLabel },
    heroValue: { color: C.mango, fontSize: 40, lineHeight: 48, ...money },
    heroSub: { ...T.footnote, color: C.heroSub },
    stat: { flex: 1, backgroundColor: C.card, borderRadius: R.card, padding: 14 },
    statLabel: { ...T.footnote, fontFamily: F.s, color: C.muted },
    statValue: { fontSize: 21, color: C.text, marginTop: 2, ...money },
    pickLabel: { ...T.subhead, color: C.muted },
    pickValue: { fontSize: 28, lineHeight: 34, color: C.ink, ...money },
    grid: { position: 'absolute', left: 0, right: 0, height: 14, flexDirection: 'row', alignItems: 'center', marginBottom: -7 },
    axis: { width: AXIS_W, ...T.caption, color: C.faint },
    gridLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.sep },
    avg: { position: 'absolute', left: AXIS_W, right: 0, height: 0 },
    avgLine: { height: 1.5, backgroundColor: C.mango, opacity: 0.95 },
    bars: { position: 'absolute', left: AXIS_W, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
    slot: { flex: 1, height: PLOT_H, justifyContent: 'flex-end', alignItems: 'center', borderRadius: 7 },
    slotOn: { backgroundColor: C.inkSoft },
    bar: { width: '58%', maxWidth: 22, minWidth: 3, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderRadius: 1 },
    xRow: { flexDirection: 'row', marginTop: 6, height: 16, marginLeft: AXIS_W },
    xCell: { flex: 1, alignItems: 'center' },
    xText: { ...T.caption, color: C.muted, textAlign: 'center' },
    legendLine: { width: 16, height: 2, borderRadius: 1, backgroundColor: C.mango, marginRight: 8 },
    insRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
    insIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.mangoSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    topRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
    track: { height: 6, borderRadius: 3, backgroundColor: C.fill, marginTop: 6, marginBottom: 4, overflow: 'hidden' },
    fill: { height: 6, borderRadius: 3, backgroundColor: C.mango },
    dayRow: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingVertical: 8, paddingHorizontal: 16 },
    sum: { fontSize: 16, color: C.text, ...money },
    rowTitle: { ...T.headline, fontFamily: F.m, color: C.text },
  });

// Geser jari di atas grafik untuk memilih batang
function syncSeries(ctl, series) {
  ctl.series = series;
  ctl.count = series.length;
}
function setPlot(ctl, r) {
  ctl.plot = r;
}
function setPlotWidth(ctl, w) {
  ctl.w = Math.max(1, w);
  measurePlot(ctl);
}
function measurePlot(ctl) {
  if (ctl.plot && ctl.plot.measureInWindow) {
    ctl.plot.measureInWindow((x, _y, w) => {
      if (w) ctl.left = x;
    });
  }
}
function makePan(ctl, setSel) {
  const pickAt = (x) => {
    const slotW = ctl.w / ctl.count;
    const i = Math.max(0, Math.min(ctl.count - 1, Math.floor((x - ctl.left) / slotW)));
    if (i !== ctl.last && ctl.series[i]) {
      ctl.last = i;
      hap.select();
      setSel(ctl.series[i].k);
    }
  };
  return PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: (_e, g) => {
      measurePlot(ctl);
      ctl.last = -1;
      pickAt(g.x0);
    },
    onPanResponderMove: (_e, g) => pickAt(g.moveX),
    onPanResponderTerminationRequest: () => false,
  });
}

export default function Laporan({ menu = [], db, rev, todayKey, openDay, goKasir, subtitle }) {
  const { C } = useTheme();
  const s = useStyles(mk);
  const ui = useStyles(mkUi);
  const lookOf = useMemo(() => Object.fromEntries(menu.map((m) => [m.name, m])), [menu]);
  const space = useSpace();
  const nowYm = todayKey.slice(0, 7);
  const nowYear = Number(todayKey.slice(0, 4));
  const [range, setRange] = useState('month');
  const [ym, setYm] = useState(nowYm);
  const [year, setYear] = useState(nowYear);
  const [sel, setSel] = useState(null);
  const [r, setR] = useState({ days: [], top: [], n: 0, omzet: 0, keluar: 0 });

  const week = lastDays(todayKey, 7);
  const from = range === 'week' ? week[0] : range === 'month' ? ym + '-01' : year + '-01-01';
  const to = range === 'week' ? todayKey : range === 'month' ? ym + '-31' : year + '-12-31';

  useEffect(() => {
    let alive = true;
    rangeReport(db, from, to).then((x) => alive && setR(x)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [db, rev, from, to]);

  // ---- deret data untuk grafik
  const byDate = {};
  r.days.forEach((d) => (byDate[d.date] = d));
  let series;
  if (range === 'year') {
    series = monthTotals(r.days, year).map((m) => ({ k: m.k, omzet: m.omzet, n: m.n, label: MON3[m.month - 1], long: prettyMonth(m.k) }));
  } else if (range === 'week') {
    series = week.map((k) => {
      const d = byDate[k];
      return { k, omzet: d ? d.omzet : 0, n: d ? d.n : 0, label: HARI[new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))).getDay()].slice(0, 3), long: shortDate(k) };
    });
  } else {
    const [y, m] = ym.split('-').map(Number);
    const dim = new Date(y, m, 0).getDate();
    series = Array.from({ length: dim }, (_, i) => {
      const k = ym + '-' + pad(i + 1);
      const d = byDate[k];
      return { k, omzet: d ? d.omzet : 0, n: d ? d.n : 0, label: String(i + 1), long: shortDate(k), show: i === 0 || i === 7 || i === 14 || i === 21 || i === dim - 1 };
    });
  }
  const maxOmzet = Math.max(0, ...series.map((x) => x.omzet));
  const top = niceMax(maxOmzet);
  const maxQty = Math.max(1, ...r.top.map((t) => t.qty));
  const bersih = r.omzet - r.keluar;
  const sellingDays = r.days.filter((d) => d.omzet > 0).length;
  const avg = sellingDays ? Math.round(r.omzet / sellingDays) : 0;
  const slotAvg = (range === 'year' ? series.filter((x) => x.omzet > 0).length : sellingDays) ? Math.round(r.omzet / (range === 'year' ? series.filter((x) => x.omzet > 0).length : sellingDays)) : 0;
  const empty = r.days.length === 0;
  const ins = insights(r.days);

  const lastSale = [...series].reverse().find((x) => x.omzet > 0);
  const selItem = series.find((x) => x.k === sel) || lastSale || null;
  const selKey = selItem ? selItem.k : null;

  // ---- geser jari di atas grafik untuk memilih batang
  const [ctl] = useState(() => ({ plot: null, left: 0, w: 1, count: 1, last: -1, series: [] }));
  useEffect(() => {
    syncSeries(ctl, series);
  }, [ctl, series]);
  const [pan] = useState(() => makePan(ctl, setSel));

  const goPrev = () => (range === 'month' ? setYm(shiftMonth(ym, -1)) : setYear(year - 1));
  const goNext = () => (range === 'month' ? setYm(shiftMonth(ym, 1)) : setYear(year + 1));
  const atNow = range === 'month' ? ym >= nowYm : year >= nowYear;
  const title = range === 'week' ? '7 hari terakhir' : range === 'month' ? prettyMonth(ym) : String(year);
  const backLabel = range === 'month' ? 'Kembali ke bulan ini' : 'Kembali ke tahun ini';
  const showBack = range === 'month' ? ym !== nowYm : range === 'year' ? year !== nowYear : false;
  const toMonth = (k) => {
    setRange('month');
    setYm(k);
    setSel(null);
  };

  return (
    <ScrollView contentContainerStyle={[ui.pad, { paddingBottom: space }]} showsVerticalScrollIndicator={false}>
      <ScreenTitle title="Laporan" subtitle={subtitle} />
      <Seg
        options={RANGES}
        value={range}
        onChange={(k) => {
          setRange(k);
          setSel(null);
        }}
      />

      <View style={s.nav}>
        {range === 'week' ? (
          <View style={s.navBtn} />
        ) : (
          <TouchableOpacity style={s.navBtn} onPress={goPrev} accessibilityRole="button" accessibilityLabel={range === 'month' ? 'Bulan sebelumnya' : 'Tahun sebelumnya'} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
            <Icon name="chevron-back" size={22} color={C.ink} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={{ flex: 1, alignItems: 'center' }}
          onPress={() => {
            setYm(nowYm);
            setYear(nowYear);
          }}
          accessibilityRole="button"
        >
          <Text style={s.navTitle}>{title}</Text>
          {showBack && <Text style={s.navBack}>{backLabel}</Text>}
        </TouchableOpacity>
        {range === 'week' ? (
          <View style={s.navBtn} />
        ) : (
          <TouchableOpacity style={[s.navBtn, atNow && { opacity: 0.25 }]} disabled={atNow} onPress={goNext} accessibilityRole="button" accessibilityLabel={range === 'month' ? 'Bulan berikutnya' : 'Tahun berikutnya'} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
            <Icon name="chevron-forward" size={22} color={C.ink} />
          </TouchableOpacity>
        )}
      </View>

      {empty ? (
        <View style={ui.card}>
          <Empty
            icon="bar-chart-outline"
            title={range === 'month' ? 'Belum ada data bulan ini' : range === 'year' ? 'Belum ada data tahun ini' : 'Belum ada data 7 hari terakhir'}
            text="Laporan terisi otomatis dari penjualan dan pengeluaran yang dicatat."
            action={goKasir && todayKey.startsWith(range === 'year' ? String(year) : nowYm) ? <Btn title="Mulai jualan" icon="cart-outline" onPress={goKasir} /> : null}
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

          <SectionTitle title={range === 'year' ? 'Omzet per bulan' : 'Omzet per hari'} />
          <View style={ui.card}>
            <View style={[ui.row, { marginBottom: 14 }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.pickLabel}>{selItem ? selItem.long : ''}</Text>
                <Text style={s.pickValue}>{rp(selItem ? selItem.omzet : 0)}</Text>
                <Text style={s.pickLabel}>{selItem && selItem.n > 0 ? selItem.n + ' transaksi' : 'Tidak ada penjualan'}</Text>
              </View>
              {!!selItem && selItem.omzet > 0 && (range === 'year' ? <Btn small kind="outline" title="Lihat bulan" icon="calendar-outline" onPress={() => toMonth(selItem.k)} /> : <Btn small kind="outline" title="Buka closing" icon="receipt-outline" onPress={() => openDay(selItem.k)} />)}
            </View>

            <View
              ref={(r) => setPlot(ctl, r)}
              style={{ height: PLOT_H }}
              onLayout={(e) => {
                setPlotWidth(ctl, e.nativeEvent.layout.width - AXIS_W);
              }}
            >
              {[1, 0.5, 0].map((f) => (
                <View key={f} style={[s.grid, { bottom: f * PLOT_H - (f === 1 ? 1 : 0) }]} pointerEvents="none">
                  <Text style={s.axis}>{compactRp(top * f)}</Text>
                  <View style={s.gridLine} />
                </View>
              ))}
              {slotAvg > 0 && (
                <View style={[s.avg, { bottom: Math.min(PLOT_H, (slotAvg / top) * PLOT_H) }]} pointerEvents="none">
                  <View style={s.avgLine} />
                </View>
              )}
              <View style={s.bars} {...pan.panHandlers}>
                {series.map((x) => {
                  const on = x.k === selKey;
                  const h = x.omzet > 0 ? Math.max(5, Math.round((x.omzet / top) * PLOT_H)) : 0;
                  const isNow = range === 'year' ? x.k === nowYm : x.k === todayKey;
                  return (
                    <Pressable
                      key={x.k}
                      onPress={() => {
                        hap.select();
                        setSel(x.k);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={x.long + ', ' + rp(x.omzet)}
                      style={[s.slot, on && s.slotOn]}
                    >
                      <View style={[s.bar, { height: h || 2 }, x.omzet > 0 ? { backgroundColor: on ? C.ink2 : isNow ? C.ink : C.barSoft } : { backgroundColor: C.line }]} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={s.xRow}>
              {series.map((x) => (
                <View key={x.k} style={s.xCell}>
                  {range === 'month' && !x.show ? null : (
                    <Text style={[s.xText, x.k === selKey && { color: C.text, fontFamily: F.b }]} numberOfLines={1}>
                      {x.label}
                    </Text>
                  )}
                </View>
              ))}
            </View>
            {slotAvg > 0 && (
              <View style={[ui.row, { marginTop: 10 }]}>
                <View style={s.legendLine} />
                <Text style={ui.foot}>{range === 'year' ? 'Rata-rata per bulan ' : 'Rata-rata per hari jualan '}{rp(slotAvg)}</Text>
              </View>
            )}
          </View>

          {!!ins && (
            <>
              <SectionTitle title="Sekilas" />
              <Group inset={62}>
                <View style={s.insRow}>
                  <View style={s.insIcon}>
                    <Icon name="trophy-outline" size={18} color={C.mangoDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>Hari terbaik</Text>
                    <Text style={ui.foot}>
                      {shortDate(ins.best.date)}, {rp(ins.best.omzet)}
                    </Text>
                  </View>
                </View>
                {!!ins.weekday && (
                  <View style={s.insRow}>
                    <View style={s.insIcon}>
                      <Icon name="calendar-outline" size={18} color={C.mangoDeep} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTitle}>Paling ramai hari {ins.weekday.name}</Text>
                      <Text style={ui.foot}>Rata-rata {rp(ins.weekday.avg)} dari {ins.weekday.n} hari jualan</Text>
                    </View>
                  </View>
                )}
              </Group>
            </>
          )}

          <SectionTitle title="Menu terlaris" />
          <Group inset={70}>
            {r.top.map((t) => (
              <View key={t.name} style={s.topRow}>
                <Avatar name={t.name} icon={lookOf[t.name] && lookOf[t.name].icon} color={lookOf[t.name] && lookOf[t.name].color} size={40} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={ui.row}>
                    <Text style={[s.rowTitle, { flex: 1 }]}>{t.name}</Text>
                    <Text style={s.sum}>{rp(t.sum)}</Text>
                  </View>
                  <View style={s.track}>
                    <View style={[s.fill, { width: Math.max(4, Math.round((t.qty / maxQty) * 100)) + '%' }]} />
                  </View>
                  <Text style={ui.foot}>{t.qty} terjual</Text>
                </View>
              </View>
            ))}
          </Group>

          <SectionTitle title={range === 'year' ? 'Per bulan' : 'Per hari'} />
          <Group>
            {range === 'year'
              ? [...series]
                  .filter((x) => x.omzet > 0)
                  .reverse()
                  .map((x) => (
                    <TouchableOpacity key={x.k} style={s.dayRow} onPress={() => toMonth(x.k)} activeOpacity={0.6} accessibilityRole="button">
                      <View style={{ flex: 1 }}>
                        <Text style={s.rowTitle}>{x.long}</Text>
                        <Text style={ui.foot}>{x.n} transaksi</Text>
                      </View>
                      <Text style={s.sum}>{rp(x.omzet)}</Text>
                      <Icon name="chevron-forward" size={16} color={C.faint} style={{ marginLeft: 6 }} />
                    </TouchableOpacity>
                  ))
              : r.days.map((d) => (
                  <TouchableOpacity key={d.date} style={s.dayRow} onPress={() => openDay(d.date)} activeOpacity={0.6} accessibilityRole="button">
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTitle}>{shortDate(d.date)}</Text>
                      <Text style={ui.foot}>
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
