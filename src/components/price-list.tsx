import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { convert, priceLevel, type Slot, type Unit } from '@/lib/prices';
import { formatHM } from '@/lib/time';
import { colors, levelColors } from '@/theme';

const ROW_H = 40;

type Props = {
  slots: Slot[];
  currentIndex: number; // -1 when the current slot is not in this list
  unit: Unit;
  vat: boolean;
  refreshing: boolean;
  onRefresh: () => void;
};

export function PriceList({ slots, currentIndex, unit, vat, refreshing, onRefresh }: Props) {
  const max = Math.max(...slots.map((s) => s.price), 1);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.headCell, styles.timeCol]}>AEG</Text>
        <Text style={[styles.headCell, styles.priceCol]}>HIND</Text>
        <Text style={[styles.headCell, styles.barCol]}>GRAAFIK</Text>
      </View>
      <FlatList
        data={slots}
        keyExtractor={(s) => String(s.start)}
        getItemLayout={(_, index) => ({ length: ROW_H, offset: ROW_H * index, index })}
        initialScrollIndex={currentIndex > 2 ? currentIndex - 2 : 0}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} />
        }
        renderItem={({ item, index }) => {
          const isCurrent = index === currentIndex;
          const isPast = currentIndex >= 0 && index < currentIndex;
          const color = levelColors[priceLevel(item.price)];
          const pct = Math.max(3, (Math.max(0, item.price) / max) * 100);
          return (
            <View style={[styles.row, isCurrent && styles.rowCurrent, isPast && styles.rowPast]}>
              {isCurrent && <View style={styles.marker} />}
              <Text style={[styles.time, styles.timeCol, isCurrent && styles.timeCurrent]}>
                {formatHM(item.start)}–{formatHM(item.end)}
              </Text>
              <Text style={[styles.price, styles.priceCol, { color }]}>
                {convert(item.price, unit, vat).toFixed(2)}
              </Text>
              <View style={[styles.barCol, styles.barTrack]}>
                <View style={[styles.bar, { width: `${pct}%`, backgroundColor: color }]} />
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headCell: { color: colors.faint, fontSize: 11, fontWeight: '600', letterSpacing: 1 },
  timeCol: { width: 110 },
  priceCol: { width: 80 },
  barCol: { flex: 1 },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  rowCurrent: { backgroundColor: colors.accentSoft },
  rowPast: { opacity: 0.35 },
  marker: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  time: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  timeCurrent: { color: colors.text, fontWeight: '700' },
  price: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  barTrack: { height: 8, justifyContent: 'center' },
  bar: { height: 8, borderRadius: 4 },
});
