import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COUNTRIES, type Country } from '@/api/elering';
import { dailySeries, monthlySeries, yearlySeries, type Series } from '@/api/history';
import { Chip, Segmented } from '@/components/buttons';
import { MultiLineChart } from '@/components/charts/basic-charts';
import { Card, COUNTRY_COLORS, COUNTRY_NAMES, ErrorView, FLAGS, Loading, ScreenHeader, SectionLabel } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { convert, unitLabel } from '@/lib/prices';
import { useSettings } from '@/state/settings';
import { colors } from '@/theme';

type Range = 'days' | 'months' | 'years';

const RANGE_TEXT: Record<Range, string> = {
  days: 'Päevased keskmised, viimased 30 päeva',
  months: 'Kuu keskmised, viimased 12 kuud',
  years: 'Aasta keskmised alates 2013',
};

export default function HistoryScreen() {
  const { settings } = useSettings();
  const { vat, unit } = settings;
  const [range, setRange] = useState<Range>('months');
  const [selected, setSelected] = useState<Country[]>(['ee', 'fi']);
  const [progress, setProgress] = useState<number | null>(null);

  const { data, error, loading } = useAsync<Series>(() => {
    if (range === 'days') return dailySeries(30);
    if (range === 'months') return monthlySeries();
    return yearlySeries(setProgress);
  }, range);

  const toggle = (c: Country) =>
    setSelected((s) => (s.includes(c) ? (s.length > 1 ? s.filter((x) => x !== c) : s) : [...s, c]));
  const fmt = (v: number | null) => (v == null ? '–' : convert(v, unit, vat).toFixed(unit === 'ckwh' ? 2 : 0));
  const shown = COUNTRIES.filter((c) => selected.includes(c));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="Hindade ajalugu" icon="📈" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Segmented
          value={range}
          onChange={setRange}
          options={[
            { value: 'days', label: '30 päeva' },
            { value: 'months', label: '12 kuud' },
            { value: 'years', label: 'Aastad' },
          ]}
        />
        <View style={styles.chips}>
          {COUNTRIES.map((c) => (
            <Chip
              key={c}
              label={`${FLAGS[c]} ${COUNTRY_NAMES[c]}`}
              active={selected.includes(c)}
              color={COUNTRY_COLORS[c]}
              onPress={() => toggle(c)}
            />
          ))}
        </View>

        {loading ? (
          <Loading
            text={
              range === 'years' && progress
                ? `Laen aastat ${progress}… (esimesel korral võtab aega, edaspidi on salvestatud)`
                : 'Laen ajalugu…'
            }
          />
        ) : error || !data ? (
          <ErrorView message={error ?? ''} />
        ) : (
          <>
            <Card>
              <SectionLabel>{`${RANGE_TEXT[range].toUpperCase()}`}</SectionLabel>
              <MultiLineChart
                labels={data.labels}
                series={shown.map((c) => ({
                  key: c,
                  color: COUNTRY_COLORS[c],
                  values: data.values[c].map((v) => (v == null ? null : convert(v, unit, vat))),
                }))}
                format={(v) => v.toFixed(unit === 'ckwh' ? 0 : 0)}
              />
              <Text style={styles.note}>
                {unitLabel(unit)} · {vat ? 'koos KM-ga' : 'ilma KM-ta'}
              </Text>
            </Card>

            <Card style={styles.table}>
              <View style={styles.row}>
                <Text style={[styles.head, styles.labelCol]}>PERIOOD</Text>
                {shown.map((c) => (
                  <Text key={c} style={[styles.head, styles.cell]}>
                    {FLAGS[c]}
                  </Text>
                ))}
              </View>
              {data.labels
                .map((label, i) => ({ label, i }))
                .reverse()
                .map(({ label, i }) => (
                  <View key={label} style={styles.row}>
                    <Text style={[styles.label, styles.labelCol]}>{label}</Text>
                    {shown.map((c) => (
                      <Text key={c} style={[styles.value, styles.cell, { color: COUNTRY_COLORS[c] }]}>
                        {fmt(data.values[c][i])}
                      </Text>
                    ))}
                  </View>
                ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { color: colors.faint, fontSize: 11, textAlign: 'center' },
  table: { gap: 0, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  head: { color: colors.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  labelCol: { width: 90 },
  cell: { flex: 1, textAlign: 'center' },
  label: { color: colors.muted, fontSize: 13 },
  value: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
