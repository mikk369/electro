import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { convert, priceLevel, type Slot, type Unit } from '@/lib/prices';
import { formatHM } from '@/lib/time';
import { colors, levelColors } from '@/theme';

type Props = { slots: Slot[]; currentIndex: number; unit: Unit; vat: boolean };

const TOP = 26;
const BOTTOM = 30;

/** Shared layout + horizontal scrolling that centres the current slot. */
function useScrollChart(currentIndex: number, step: number) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const ref = useRef<ScrollViewInstance>(null);
  const scrollToCurrent = () => {
    if (currentIndex < 0 || size.w === 0) return;
    const x = currentIndex * step - size.w / 2 + step;
    ref.current?.scrollTo({ x: Math.max(0, x), animated: false });
  };
  return { size, setSize, ref, scrollToCurrent };
}

function scale(values: number[], h: number) {
  const max = Math.max(...values, 0.01);
  const min = Math.min(0, ...values);
  const plotH = Math.max(1, h - TOP - BOTTOM);
  return (v: number) => TOP + ((max - v) / (max - min)) * plotH;
}

const isHourly = (slots: Slot[]) => slots.length > 0 && slots[0].end - slots[0].start >= 3_600_000;
const decimals = (unit: Unit) => (unit === 'ckwh' ? 2 : 0);

/** Scrollable bar chart, current slot highlighted. */
export function PriceBars({ slots, currentIndex, unit, vat }: Props) {
  const hourly = isHourly(slots);
  const barW = hourly ? 34 : 14;
  const gap = hourly ? 8 : 4;
  const step = barW + gap;
  const { size, setSize, ref, scrollToCurrent } = useScrollChart(currentIndex, step);
  const values = slots.map((s) => convert(s.price, unit, vat));
  const y = scale(values, size.h);
  const y0 = y(0);
  const width = gap + slots.length * step;

  return (
    <View style={styles.fill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.h > 0 && (
        <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={scrollToCurrent}>
          <Svg width={width} height={size.h}>
            {slots.map((s, i) => {
              const v = values[i];
              const x = gap + i * step;
              const yv = y(v);
              const isCur = i === currentIndex;
              const label = formatHM(s.start);
              const showTime = hourly || label.endsWith(':00');
              return (
                <G key={s.start} opacity={currentIndex >= 0 && i < currentIndex ? 0.35 : 1}>
                  <Rect
                    x={x}
                    y={Math.min(yv, y0)}
                    width={barW}
                    height={Math.max(2, Math.abs(y0 - yv))}
                    rx={hourly ? 6 : 3}
                    fill={levelColors[priceLevel(s.price)]}
                    stroke={isCur ? colors.text : 'none'}
                    strokeWidth={isCur ? 2 : 0}
                  />
                  {(hourly || isCur) && (
                    <SvgText
                      x={x + barW / 2}
                      y={Math.min(yv, y0) - 6}
                      fill={isCur ? colors.text : colors.muted}
                      fontSize={isCur ? 11 : 10}
                      fontWeight={isCur ? 'bold' : 'normal'}
                      textAnchor="middle">
                      {v.toFixed(decimals(unit))}
                    </SvgText>
                  )}
                  {showTime && (
                    <SvgText
                      x={x + barW / 2}
                      y={size.h - BOTTOM + 18}
                      fill={isCur ? colors.accent : colors.faint}
                      fontSize={10}
                      fontWeight={isCur ? 'bold' : 'normal'}
                      textAnchor="middle">
                      {label}
                    </SvgText>
                  )}
                </G>
              );
            })}
          </Svg>
        </ScrollView>
      )}
    </View>
  );
}

/** Scrollable line chart with gradient area. */
export function PriceLine({ slots, currentIndex, unit, vat }: Props) {
  const hourly = isHourly(slots);
  const step = hourly ? 46 : 18;
  const pad = 24;
  const { size, setSize, ref, scrollToCurrent } = useScrollChart(currentIndex, step);
  const values = slots.map((s) => convert(s.price, unit, vat));
  const y = scale(values, size.h);
  const width = pad * 2 + Math.max(0, slots.length - 1) * step;
  const pts = values.map((v, i) => ({ x: pad + i * step, y: y(v) }));
  const bottom = size.h - BOTTOM;

  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const area =
    pts.length > 0 ? `${line} L${pts[pts.length - 1].x},${bottom} L${pts[0].x},${bottom} Z` : '';
  const cur = currentIndex >= 0 ? pts[currentIndex] : undefined;

  return (
    <View style={styles.fill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.h > 0 && (
        <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={scrollToCurrent}>
          <Svg width={width} height={size.h}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.accent} stopOpacity={0.35} />
                <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={area} fill="url(#area)" />
            {cur && (
              <Line x1={cur.x} x2={cur.x} y1={TOP - 10} y2={bottom} stroke={colors.faint} strokeDasharray="4 4" />
            )}
            <Path d={line} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
            {slots.map((s, i) => {
              const p = pts[i];
              const isCur = i === currentIndex;
              const label = formatHM(s.start);
              const past = currentIndex >= 0 && i < currentIndex;
              return (
                <G key={s.start} opacity={past ? 0.4 : 1}>
                  {(hourly || isCur) && (
                    <Circle
                      cx={p.x}
                      cy={p.y}
                      r={isCur ? 6 : 4}
                      fill={levelColors[priceLevel(s.price)]}
                      stroke={isCur ? colors.text : colors.bg}
                      strokeWidth={2}
                    />
                  )}
                  {(hourly || isCur) && (
                    <SvgText
                      x={p.x}
                      y={p.y - 11}
                      fill={isCur ? colors.text : colors.muted}
                      fontSize={isCur ? 11 : 10}
                      fontWeight={isCur ? 'bold' : 'normal'}
                      textAnchor="middle">
                      {values[i].toFixed(decimals(unit))}
                    </SvgText>
                  )}
                  {(hourly || label.endsWith(':00')) && (
                    <SvgText
                      x={p.x}
                      y={bottom + 18}
                      fill={isCur ? colors.accent : colors.faint}
                      fontSize={10}
                      fontWeight={isCur ? 'bold' : 'normal'}
                      textAnchor="middle">
                      {label}
                    </SvgText>
                  )}
                </G>
              );
            })}
          </Svg>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
