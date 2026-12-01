import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COUNTRIES } from '@/api/elering';
import { Segmented } from '@/components/buttons';
import { FLAGS, Loading, ScreenHeader } from '@/components/ui';
import { useNow } from '@/hooks/use-async';
import { convert, priceLevel, sliceRange, stats, toSlots, unitLabel } from '@/lib/prices';
import { dayStart, formatHM } from '@/lib/time';
import { usePrices } from '@/state/prices';
import { useSettings } from '@/state/settings';
import { colors, levelColors } from '@/theme';

const ROW_H = 44;

type Row = { start: number; end: number; prices: (number | null)[] };

export default function CompareScreen() {
  const { data } = usePrices();
  const { settings, update } = useSettings();
  const { vat, unit, hourly } = settings;
  const now = useNow(30_000);
  const [day, setDay] = useState<'today' | 'tomorrow'>('today');

  const offset = day === 'today' ? 0 : 1;
  const from = dayStart(now, offset);
  const to = dayStart(now, offset + 1);

  const { rows, averages } = useMemo(() => {
    const perCountry = COUNTRIES.map((c) => toSlots(sliceRange(data?.[c] ?? [], from, to), hourly));
    const base = perCountry.find((s) => s.length > 0) ?? [];
    const maps = perCountry.map((slots) => new Map(slots.map((s) => [s.start, s.price])));
    return {
      rows: base.map<Row>((s) => ({ start: s.start, end: s.end, prices: maps.map((m) => m.get(s.start) ?? null) })),
      averages: perCountry.map((slots) => stats(slots)?.avg ?? null),
    };
  }, [data, from, to, hourly]);

  const currentIdx = day === 'today' ? rows.findIndex((r) => now >= r.start && now < r.end) : -1;
  const fmt = (v: number | null) => (v == null ? '–' : convert(v, unit, vat).toFixed(unit === 'ckwh' ? 2 : 1));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="Võrdlus" icon="🌍" />
      <View style={styles.controls}>
        <Segmented
          value={day}
          onChange={setDay}
          options={[
            { value: 'today', label: 'Täna' },
            { value: 'tomorrow', label: 'Homme' },
          ]}
        />
        <Segmented
          value={hourly ? 'h' : 'q'}
          onChange={(v) => update({ hourly: v === 'h' })}
          options={[
            { value: 'h', label: 'Tund' },
            { value: 'q', label: '15 min' },
          ]}
        />
      </View>

      <View style={styles.headRow}>
        <Text style={[styles.headTime, styles.timeCol]}>AEG</Text>
        {COUNTRIES.map((c) => (
          <View key={c} style={styles.cellCol}>
            <Text style={styles.flag}>{FLAGS[c]}</Text>
            <Text style={styles.unit}>{unitLabel(unit)}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.headRow, styles.avgRow]}>
        <Text style={[styles.avgLabel, styles.timeCol]}>KESKM</Text>
        {averages.map((a, i) => (
          <Text key={COUNTRIES[i]} style={[styles.cellCol, styles.avgValue]}>
            {fmt(a)}
          </Text>
        ))}
      </View>

      {!data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Text style={styles.empty}>
          {day === 'tomorrow' ? 'Homsed hinnad avaldatakse tavaliselt umbes kell 14:00.' : 'Andmed puuduvad.'}
        </Text>
      ) : (
        <FlatList
          key={`${day}-${hourly}`}
          data={rows}
          keyExtractor={(r) => String(r.start)}
          getItemLayout={(_, index) => ({ length: ROW_H, offset: ROW_H * index, index })}
          initialScrollIndex={currentIdx > 2 ? currentIdx - 2 : 0}
          renderItem={({ item, index }) => {
            const isCur = index === currentIdx;
            return (
              <View style={[styles.row, isCur && styles.rowCurrent, currentIdx >= 0 && index < currentIdx && styles.past]}>
                {isCur && <View style={styles.marker} />}
                <Text style={[styles.time, styles.timeCol, isCur && styles.timeCur]}>
                  {formatHM(item.start)}
                  {'\n'}
                  {formatHM(item.end)}
                </Text>
                {item.prices.map((p, i) => {
                  const color = p == null ? colors.faint : levelColors[priceLevel(p)];
                  return (
                    <View key={COUNTRIES[i]} style={styles.cellCol}>
                      <View style={[styles.cell, { backgroundColor: `${color}22` }]}>
                        <Text style={[styles.cellText, { color }]}>{fmt(p)}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  controls: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  avgRow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingBottom: 10 },
  headTime: { color: colors.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  timeCol: { width: 56 },
  cellCol: { flex: 1, alignItems: 'center' },
  flag: { fontSize: 22 },
  unit: { color: colors.faint, fontSize: 9 },
  avgLabel: { color: colors.faint, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  avgValue: { color: colors.text, fontWeight: '700', fontSize: 13, textAlign: 'center', fontVariant: ['tabular-nums'] },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  rowCurrent: { backgroundColor: colors.accentSoft },
  past: { opacity: 0.4 },
  marker: { position: 'absolute', left: 0, top: 6, bottom: 6, width: 3, borderRadius: 2, backgroundColor: colors.accent },
  time: { color: colors.muted, fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] },
  timeCur: { color: colors.text, fontWeight: '700' },
  cell: { width: '88%', paddingVertical: 6, borderRadius: 8, alignItems: 'center' },
  cellText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { color: colors.muted, textAlign: 'center', padding: 32 },
});
