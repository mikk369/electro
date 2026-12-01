import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GridButton, IconButton } from '@/components/buttons';
import { PriceBars, PriceLine } from '@/components/charts/price-charts';
import { PriceList } from '@/components/price-list';
import { Loading } from '@/components/ui';
import { useNow } from '@/hooks/use-async';
import { cheapestWindow, convert, priceLevel, sliceRange, stats, toSlots, unitLabel } from '@/lib/prices';
import { dayStart, formatDateEt, formatHM, formatHMS } from '@/lib/time';
import { usePrices } from '@/state/prices';
import { useSettings } from '@/state/settings';
import { colors, levelColors } from '@/theme';

const HOUR = 3_600_000;

export default function HomeScreen() {
  const { data, error, loading, reload } = usePrices();
  const { settings, update } = useSettings();
  const { vat, unit, hourly, view } = settings;
  const now = useNow(1000);
  const [day, setDay] = useState<'today' | 'tomorrow'>('today');

  const todayStart = dayStart(now);
  const tomorrowStart = dayStart(now, 1);
  const afterStart = dayStart(now, 2);

  const todaySlots = useMemo(
    () => toSlots(sliceRange(data?.ee ?? [], todayStart, tomorrowStart), hourly),
    [data, todayStart, tomorrowStart, hourly],
  );
  const tomorrowSlots = useMemo(
    () => toSlots(sliceRange(data?.ee ?? [], tomorrowStart, afterStart), hourly),
    [data, tomorrowStart, afterStart, hourly],
  );

  const isToday = day === 'today';
  const slots = isToday ? todaySlots : tomorrowSlots;
  const currentIdx = todaySlots.findIndex((s) => now >= s.start && now < s.end);
  const current = currentIdx >= 0 ? todaySlots[currentIdx] : undefined;
  const st = stats(slots);
  const cheapest = cheapestWindow(slots, HOUR, isToday ? (current?.start ?? now) : 0);
  const listIndex = isToday ? currentIdx : -1;

  const fmt = (eurMwh: number) => convert(eurMwh, unit, vat).toFixed(unit === 'ckwh' ? 2 : 1);

  const chart =
    view === 'bars' ? (
      <PriceBars slots={slots} currentIndex={listIndex} unit={unit} vat={vat} />
    ) : view === 'line' ? (
      <PriceLine slots={slots} currentIndex={listIndex} unit={unit} vat={vat} />
    ) : (
      <PriceList
        slots={slots}
        currentIndex={listIndex}
        unit={unit}
        vat={vat}
        refreshing={loading}
        onRefresh={reload}
      />
    );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>⚡</Text>
          </View>
          <Text style={styles.brandText}>ELECTRO</Text>
          <Text style={styles.flag}>🇪🇪</Text>
          <View style={[styles.badge, error ? styles.badgeOff : null]}>
            <View style={[styles.dot, { backgroundColor: error ? colors.danger : levelColors[0] }]} />
            <Text style={styles.badgeText}>{error ? 'OFFLINE' : 'LIVE'}</Text>
          </View>
          <View style={styles.spacer} />
          <IconButton icon="ellipsis-vertical" onPress={() => router.push('/settings')} />
        </View>

        <View style={styles.priceRow}>
          <View style={styles.priceBlock}>
            <Text style={styles.subtle}>
              {current ? `HETKE BÖRSIHIND ${formatHM(current.start)}–${formatHM(current.end)}` : 'HETKE BÖRSIHIND'}
            </Text>
            <View style={styles.priceLine}>
              <Text
                style={[styles.bigPrice, { color: current ? levelColors[priceLevel(current.price)] : colors.muted }]}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {current ? fmt(current.price) : '–'}
              </Text>
              <Text style={styles.bigUnit}>{unitLabel(unit)}</Text>
            </View>
          </View>
          <View style={styles.views}>
            <IconButton icon="list" active={view === 'list'} onPress={() => update({ view: 'list' })} />
            <IconButton icon="bar-chart" active={view === 'bars'} onPress={() => update({ view: 'bars' })} />
            <IconButton icon="trending-up" active={view === 'line'} onPress={() => update({ view: 'line' })} />
          </View>
        </View>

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

      <View style={styles.dayRow}>
        <Text style={styles.dayLabel}>{isToday ? 'TÄNA' : 'HOMME'}</Text>
        <Text style={styles.dayDate}>
          {formatDateEt(isToday ? todayStart : tomorrowStart)} · {vat ? 'koos KM-ga' : 'ilma KM-ta'}
        </Text>
      </View>

      <View style={styles.content}>
        {!data && loading ? (
          <Loading />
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
              {isToday ? 'Tänaseid hindu pole saadaval.' : 'Homsed hinnad avaldatakse tavaliselt umbes kell 14:00.'}
            </Text>
          </View>
        ) : (
          <View key={`${day}-${hourly}-${view}`} style={styles.content}>
            {chart}
          </View>
        )}
      </View>

      <View style={styles.bottom}>
        <View style={styles.clockCard}>
          <Text style={styles.clock}>{formatHMS(now)}</Text>
          <Text style={styles.clockDate}>{formatDateEt(now)}</Text>
        </View>
        <View style={styles.grid}>
          <GridButton label="Homme" active={!isToday} onPress={() => setDay(isToday ? 'tomorrow' : 'today')} />
          <GridButton label="15min" active={!hourly} onPress={() => update({ hourly: !hourly })} />
          <GridButton label="KM" active={vat} onPress={() => update({ vat: !vat })} />
          <GridButton
            label="MWh"
            active={unit === 'mwh'}
            onPress={() => update({ unit: unit === 'mwh' ? 'ckwh' : 'mwh' })}
          />
        </View>
        <View style={styles.grid}>
          <GridButton label="Ajalugu" onPress={() => router.push('/history')} />
          <GridButton label="Kalkulaator" onPress={() => router.push('/calculator')} />
          <GridButton label="Tootmine" onPress={() => router.push('/production')} />
          <GridButton label="Võrdlus" onPress={() => router.push('/compare')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value, highlight, wide }: { label: string; value: string; highlight?: boolean; wide?: boolean }) {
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
  spacer: { flex: 1 },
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
  brandText: { color: colors.text, fontSize: 13, fontWeight: '800', letterSpacing: 3 },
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
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 12 },
  priceBlock: { flex: 1 },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  views: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  bigPrice: { fontSize: 54, fontWeight: '800', fontVariant: ['tabular-nums'], flexShrink: 1 },
  bigUnit: { color: colors.muted, fontSize: 17, fontWeight: '600' },
  subtle: { color: colors.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  stats: {
    flexDirection: 'row',
    marginTop: 10,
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
    paddingTop: 14,
    paddingBottom: 4,
  },
  dayLabel: { color: colors.accent, fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  dayDate: { color: colors.muted, fontSize: 12 },
  content: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  message: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  retry: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.accentSoft },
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
