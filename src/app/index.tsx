import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GridButton } from '@/components/buttons';
import { PriceList } from '@/components/price-list';
import { useNow, usePrices } from '@/hooks/use-prices';
import {
  cheapestWindow,
  convert,
  priceLevel,
  stats,
  toSlots,
  unitLabel,
  type Unit,
} from '@/lib/prices';
import { dayStart, formatDateEt, formatHM, formatHMS } from '@/lib/time';
import { colors, levelColors } from '@/theme';

const HOUR = 3_600_000;

export default function HomeScreen() {
  const { data, error, loading, reload } = usePrices();
  const now = useNow(1000);

  const [day, setDay] = useState<'today' | 'tomorrow'>('today');
  const [hourly, setHourly] = useState(true);
  const [vat, setVat] = useState(true);
  const [unit, setUnit] = useState<Unit>('ckwh');

  const todayStart = dayStart(now);
  const tomorrowStart = dayStart(now, 1);
  const afterStart = dayStart(now, 2);

  const todaySlots = useMemo(
    () => toSlots((data?.ee ?? []).filter((p) => p.ts >= todayStart && p.ts < tomorrowStart), hourly),
    [data, todayStart, tomorrowStart, hourly],
  );
  const tomorrowSlots = useMemo(
    () => toSlots((data?.ee ?? []).filter((p) => p.ts >= tomorrowStart && p.ts < afterStart), hourly),
    [data, tomorrowStart, afterStart, hourly],
  );

  const isToday = day === 'today';
  const slots = isToday ? todaySlots : tomorrowSlots;
  const currentIdx = todaySlots.findIndex((s) => now >= s.start && now < s.end);
  const current = currentIdx >= 0 ? todaySlots[currentIdx] : undefined;
  const st = stats(slots);
  const cheapest = cheapestWindow(slots, HOUR, isToday ? (current?.start ?? now) : 0);

  const fmt = (eurMwh: number) => convert(eurMwh, unit, vat).toFixed(2);
  const comingSoon = (name: string) =>
    Alert.alert(name, 'See vaade valmib järgmistes arendusetappides.');

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>⚡</Text>
          </View>
          <Text style={styles.brandText}>ELECTRO · BÖRSIHIND</Text>
          <Text style={styles.flag}>🇪🇪</Text>
          <View style={[styles.badge, error ? styles.badgeOff : null]}>
            <View style={[styles.dot, { backgroundColor: error ? colors.danger : levelColors[0] }]} />
            <Text style={styles.badgeText}>{error ? 'OFFLINE' : 'LIVE'}</Text>
          </View>
        </View>

        <View style={styles.priceRow}>
          <Text
            style={[
              styles.bigPrice,
              { color: current ? levelColors[priceLevel(current.price)] : colors.muted },
            ]}>
            {current ? fmt(current.price) : '–'}
          </Text>
          <Text style={styles.bigUnit}>{unitLabel(unit)}</Text>
        </View>
        <Text style={styles.subtle}>
          {current ? `Hetkel ${formatHM(current.start)}–${formatHM(current.end)}` : ' '}
          {vat ? ' · koos KM-ga' : ' · ilma KM-ta'}
        </Text>

        {/* Stats */}
        <View style={styles.stats}>
          <Stat label="MIN" value={st ? fmt(st.min) : '–'} />
          <Stat label="KESKM" value={st ? fmt(st.avg) : '–'} />
          <Stat label="MAX" value={st ? fmt(st.max) : '–'} />
          <Stat
            label="SOODSAIM TUND"
            value={cheapest ? `${formatHM(cheapest.start)}–${formatHM(cheapest.end)}` : '–'}
            highlight
            wide
          />
        </View>
      </View>

      {/* Day label */}
      <View style={styles.dayRow}>
        <Text style={styles.dayLabel}>{isToday ? 'TÄNA' : 'HOMME'}</Text>
        <Text style={styles.dayDate}>{formatDateEt(isToday ? todayStart : tomorrowStart)}</Text>
      </View>

      {/* List */}
      <View style={styles.listArea}>
        {!data && loading ? (
          <ActivityIndicator color={colors.accent} style={styles.center} />
        ) : !data && error ? (
          <View style={styles.center}>
            <Text style={styles.message}>Hindu ei õnnestunud laadida.</Text>
            <Pressable onPress={reload} style={styles.retry}>
              <Text style={styles.retryText}>Proovi uuesti</Text>
            </Pressable>
          </View>
        ) : slots.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.message}>
              {isToday
                ? 'Tänaseid hindu pole saadaval.'
                : 'Homsed hinnad avaldatakse tavaliselt umbes kell 14:00.'}
            </Text>
          </View>
        ) : (
          <PriceList
            key={`${day}-${hourly}`}
            slots={slots}
            currentIndex={isToday ? currentIdx : -1}
            unit={unit}
            vat={vat}
            refreshing={loading}
            onRefresh={reload}
          />
        )}
      </View>

      {/* Bottom panel */}
      <View style={styles.bottom}>
        <View style={styles.clockCard}>
          <Text style={styles.clock}>{formatHMS(now)}</Text>
          <Text style={styles.clockDate}>{formatDateEt(now)}</Text>
        </View>
        <View style={styles.grid}>
          <GridButton label="Homme" active={!isToday} onPress={() => setDay(isToday ? 'tomorrow' : 'today')} />
          <GridButton label="15min" active={!hourly} onPress={() => setHourly((h) => !h)} />
          <GridButton label="KM" active={vat} onPress={() => setVat((v) => !v)} />
          <GridButton label="MWh" active={unit === 'mwh'} onPress={() => setUnit((u) => (u === 'mwh' ? 'ckwh' : 'mwh'))} />
        </View>
        <View style={styles.grid}>
          <GridButton label="Ajalugu" onPress={() => comingSoon('Ajalugu')} />
          <GridButton label="Kalkulaator" onPress={() => comingSoon('Kalkulaator')} />
          <GridButton label="Tootmine" onPress={() => comingSoon('Tootmine')} />
          <GridButton label="Võrdlus" onPress={() => comingSoon('Võrdlus')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Stat({
  label,
  value,
  highlight,
  wide,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  wide?: boolean;
}) {
  return (
    <View style={[styles.stat, wide && styles.statWide]}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.statValue, highlight && { color: levelColors[0] }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 16, color: colors.amber },
  brandText: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  flag: { fontSize: 16 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(46,204,113,0.4)',
    backgroundColor: 'rgba(46,204,113,0.1)',
  },
  badgeOff: { borderColor: 'rgba(242,92,84,0.4)', backgroundColor: 'rgba(242,92,84,0.1)' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { color: colors.text, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 10 },
  bigPrice: { fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bigUnit: { color: colors.muted, fontSize: 18, fontWeight: '600' },
  subtle: { color: colors.faint, fontSize: 12 },
  stats: {
    flexDirection: 'row',
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statWide: { flex: 1.8 },
  statLabel: { color: colors.faint, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  statValue: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
  },
  dayLabel: { color: colors.accent, fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  dayDate: { color: colors.muted, fontSize: 12 },
  listArea: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  message: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  retry: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
  },
  retryText: { color: colors.text, fontWeight: '600' },
  bottom: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  clockCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clock: { color: colors.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  clockDate: { color: colors.muted, fontSize: 13 },
  grid: { flexDirection: 'row', gap: 8 },
});
