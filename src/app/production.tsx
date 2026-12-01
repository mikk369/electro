import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COUNTRIES } from '@/api/elering';
import { breakdown, dailyProduction, todayHourly, type ProdAvg } from '@/api/production';
import { IconButton, Segmented } from '@/components/buttons';
import { Donut, StackedBars } from '@/components/charts/basic-charts';
import { Card, COUNTRY_NAMES, ErrorView, FLAGS, Loading, ScreenHeader, SectionLabel } from '@/components/ui';
import { useAsync, useNow } from '@/hooks/use-async';
import { showMessage } from '@/lib/dialog';
import { formatHM } from '@/lib/time';
import { colors } from '@/theme';

const PART_COLORS = { solar: colors.violet, renewable: '#2ECC71', fossil: '#F7904A' };
const PART_ORDER = ['solar', 'renewable', 'fossil'] as const;
const PART_LABELS = { solar: 'Päike (prognoos)', renewable: 'Muu taastuv', fossil: 'Mittetaastuv' };
const PART_ICONS = { solar: 'sunny-outline', renewable: 'leaf-outline', fossil: 'business-outline' } as const;

export default function ProductionScreen() {
  const [mode, setMode] = useState<'now' | 'history'>('now');

  const pickCountry = (c: (typeof COUNTRIES)[number]) => {
    if (c !== 'ee') {
      showMessage(
        COUNTRY_NAMES[c],
        'Läti, Leedu ja Soome tootmisandmed vajavad ENTSO-E andmeallikat. See lisandub hiljem.',
      );
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="Tootmine" icon="⚡" />
      <View style={styles.countries}>
        {COUNTRIES.map((c) => (
          <Pressable key={c} onPress={() => pickCountry(c)} style={[styles.country, c === 'ee' ? styles.countryActive : styles.countryOff]}>
            <Text style={styles.countryFlag}>{FLAGS[c]}</Text>
            <Text style={styles.countryName}>{COUNTRY_NAMES[c]}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.modeRow}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'now', label: 'Täna' },
            { value: 'history', label: 'Ajalugu' },
          ]}
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>{mode === 'now' ? <NowView /> : <HistoryView />}</ScrollView>
    </SafeAreaView>
  );
}

function NowView() {
  const tick = useNow(5 * 60_000); // refresh every 5 min
  const { data, error, loading } = useAsync(todayHourly, String(tick));
  const [chart, setChart] = useState<'bars' | 'donut'>('bars');

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorView message={error ?? ''} />;
  const latest = data.latest;
  if (!latest) return <ErrorView message="Tänased andmed puuduvad" />;

  const parts = breakdown(latest);
  const renewPct = latest.total > 0 ? (latest.renewable / latest.total) * 100 : 0;
  const balance = latest.consumption != null ? latest.total - latest.consumption : null;

  return (
    <>
      <SectionLabel right={<Text style={styles.faint}>seis {formatHM(latest.ts)}</Text>}>HETKEL</SectionLabel>
      <View style={styles.bigRow}>
        <View style={[styles.big, styles.bigRenew]}>
          <Text style={[styles.bigValue, { color: colors.amber }]}>{renewPct.toFixed(0)}%</Text>
          <Text style={styles.bigLabel}>Taastuvenergia</Text>
        </View>
        <View style={styles.big}>
          <Text style={styles.bigValue}>{latest.total.toFixed(0)}</Text>
          <Text style={styles.bigLabel}>MW toodang</Text>
        </View>
      </View>
      {latest.consumption != null && balance != null ? (
        <Text style={styles.centerNote}>
          Tarbimine {latest.consumption.toFixed(0)} MW ·{' '}
          {balance < 0 ? `import ${Math.abs(balance).toFixed(0)} MW` : `eksport ${balance.toFixed(0)} MW`}
        </Text>
      ) : null}
      <Text style={styles.centerNote}>☀ Päike põhineb Eleringi prognoosil</Text>

      <View style={styles.chartToggle}>
        <IconButton icon="stats-chart" active={chart === 'bars'} onPress={() => setChart('bars')} />
        <IconButton icon="pie-chart" active={chart === 'donut'} onPress={() => setChart('donut')} />
      </View>

      <Card>
        {chart === 'donut' ? (
          <View style={styles.donutWrap}>
            <Donut parts={PART_ORDER.map((k) => ({ value: parts[k], color: PART_COLORS[k] }))} />
            <View style={styles.donutCenter}>
              <Text style={styles.donutValue}>{latest.total.toFixed(0)}</Text>
              <Text style={styles.faint}>MW</Text>
            </View>
          </View>
        ) : null}
        {PART_ORDER.map((k) => {
          const pct = latest.total > 0 ? (parts[k] / latest.total) * 100 : 0;
          return (
            <View key={k} style={styles.part}>
              <View style={styles.partHead}>
                <Ionicons name={PART_ICONS[k]} size={18} color={PART_COLORS[k]} />
                <Text style={styles.partLabel}>{PART_LABELS[k]}</Text>
                <Text style={styles.partPct}>{pct.toFixed(0)}%</Text>
              </View>
              {chart === 'bars' ? (
                <View style={styles.track}>
                  <View style={[styles.fillBar, { width: `${Math.max(1, pct)}%`, backgroundColor: PART_COLORS[k] }]} />
                </View>
              ) : null}
              <Text style={styles.partMw}>{parts[k].toFixed(0)} MW</Text>
            </View>
          );
        })}
      </Card>

      <SectionLabel>TÄNA · MW (TUNNI KESKMINE)</SectionLabel>
      <HourTable hours={data.hours} />
    </>
  );
}

function HourTable({ hours }: { hours: ProdAvg[] }) {
  return (
    <Card style={styles.table}>
      <View style={styles.tRow}>
        <Text style={[styles.tHead, styles.tTime]}>AEG</Text>
        {PART_ORDER.map((k) => (
          <View key={k} style={styles.tCell}>
            <Ionicons name={PART_ICONS[k]} size={14} color={PART_COLORS[k]} />
          </View>
        ))}
        <Text style={[styles.tHead, styles.tCell]}>KOKKU</Text>
      </View>
      {hours.map((h) => {
        const p = breakdown(h);
        return (
          <View key={h.start} style={styles.tRow}>
            <Text style={[styles.tTimeText, styles.tTime]}>
              {formatHM(h.start)}–{formatHM(h.start + 3_600_000)}
            </Text>
            {PART_ORDER.map((k) => (
              <Text key={k} style={[styles.tValue, styles.tCell, { color: PART_COLORS[k] }]}>
                {p[k].toFixed(0)}
              </Text>
            ))}
            <Text style={[styles.tValue, styles.tCell]}>{h.total.toFixed(0)}</Text>
          </View>
        );
      })}
    </Card>
  );
}

function HistoryView() {
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const { data, error, loading } = useAsync(() => dailyProduction(Number(days)), days);

  if (loading) return <Loading text="Laen tootmisandmeid…" />;
  if (error || !data) return <ErrorView message={error ?? ''} />;

  const totalGwh = data.reduce((a, d) => a + d.gwh.solar + d.gwh.renewable + d.gwh.fossil, 0);
  const renewGwh = data.reduce((a, d) => a + d.gwh.solar + d.gwh.renewable, 0);

  return (
    <>
      <Segmented
        value={days}
        onChange={setDays}
        options={[
          { value: '7', label: '7 päeva' },
          { value: '30', label: '30 päeva' },
          { value: '90', label: '90 päeva' },
        ]}
      />
      <View style={styles.bigRow}>
        <View style={[styles.big, styles.bigRenew]}>
          <Text style={[styles.bigValue, { color: colors.amber }]}>
            {totalGwh > 0 ? ((renewGwh / totalGwh) * 100).toFixed(0) : 0}%
          </Text>
          <Text style={styles.bigLabel}>Taastuv osakaal</Text>
        </View>
        <View style={styles.big}>
          <Text style={styles.bigValue}>{totalGwh.toFixed(0)}</Text>
          <Text style={styles.bigLabel}>GWh kokku</Text>
        </View>
      </View>
      <Card>
        <SectionLabel>PÄEVANE TOODANG · GWh</SectionLabel>
        <StackedBars
          labels={data.map((d) => d.label)}
          stacks={data.map((d) => PART_ORDER.map((k) => d.gwh[k]))}
          colors={PART_ORDER.map((k) => PART_COLORS[k])}
        />
        <View style={styles.legend}>
          {PART_ORDER.map((k) => (
            <View key={k} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: PART_COLORS[k] }]} />
              <Text style={styles.faint}>{PART_LABELS[k]}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card style={styles.table}>
        <View style={styles.tRow}>
          <Text style={[styles.tHead, styles.tTime]}>PÄEV</Text>
          <Text style={[styles.tHead, styles.tCell]}>TAASTUV</Text>
          <Text style={[styles.tHead, styles.tCell]}>GWh</Text>
          <Text style={[styles.tHead, styles.tCell]}>KESKM MW</Text>
        </View>
        {[...data].reverse().map((d) => {
          const total = d.gwh.solar + d.gwh.renewable + d.gwh.fossil;
          return (
            <View key={d.start} style={styles.tRow}>
              <Text style={[styles.tTimeText, styles.tTime]}>{d.label}</Text>
              <Text style={[styles.tValue, styles.tCell, { color: '#2ECC71' }]}>
                {total > 0 ? (((d.gwh.solar + d.gwh.renewable) / total) * 100).toFixed(0) : 0}%
              </Text>
              <Text style={[styles.tValue, styles.tCell]}>{total.toFixed(1)}</Text>
              <Text style={[styles.tValue, styles.tCell]}>{d.total.toFixed(0)}</Text>
            </View>
          );
        })}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  countries: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  country: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  countryActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  countryOff: { opacity: 0.45 },
  countryFlag: { fontSize: 22 },
  countryName: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  modeRow: { padding: 16, paddingBottom: 4 },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  faint: { color: colors.faint, fontSize: 12 },
  bigRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  big: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bigRenew: { borderColor: colors.amber, borderWidth: 1.5 },
  bigValue: { color: colors.text, fontSize: 36, fontWeight: '800' },
  bigLabel: { color: colors.muted, fontSize: 12 },
  centerNote: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  chartToggle: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  donutWrap: { alignItems: 'center', justifyContent: 'center' },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutValue: { color: colors.text, fontSize: 26, fontWeight: '800' },
  part: { gap: 6 },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  partLabel: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  partPct: { color: colors.text, fontSize: 14, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden' },
  fillBar: { height: 8, borderRadius: 4 },
  partMw: { color: colors.faint, fontSize: 11, textAlign: 'right' },
  table: { gap: 0, paddingVertical: 8 },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tHead: { color: colors.faint, fontSize: 10, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  tTime: { width: 92, textAlign: 'left' },
  tCell: { flex: 1, alignItems: 'center', textAlign: 'center' },
  tTimeText: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  tValue: { color: colors.text, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
});
