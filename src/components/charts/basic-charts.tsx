import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

type LineSeries = { key: string; color: string; values: (number | null)[] };

/** Multi-series line chart that fits its width (history view). */
export function MultiLineChart({
  labels,
  series,
  format,
  height = 220,
}: {
  labels: string[];
  series: LineSeries[];
  format: (v: number) => string;
  height?: number;
}) {
  const [w, setW] = useState(0);
  const left = 44;
  const right = 12;
  const top = 12;
  const bottom = 26;

  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const max = all.length ? Math.max(...all) : 1;
  const min = Math.min(0, ...all);
  const plotW = Math.max(1, w - left - right);
  const plotH = height - top - bottom;
  const n = labels.length;
  const x = (i: number) => left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => top + ((max - v) / (max - min || 1)) * plotH;
  const ticks = [0, 1, 2, 3].map((k) => min + ((max - min) * k) / 3);
  const labelEvery = Math.max(1, Math.ceil(n / 6));

  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {ticks.map((t) => (
            <G key={t}>
              <Line x1={left} x2={w - right} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
              <SvgText x={left - 6} y={y(t) + 4} fill={colors.faint} fontSize={10} textAnchor="end">
                {format(t)}
              </SvgText>
            </G>
          ))}
          {labels.map((l, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <SvgText key={l + i} x={x(i)} y={height - 8} fill={colors.faint} fontSize={10} textAnchor="middle">
                {l}
              </SvgText>
            ) : null,
          )}
          {series.map((s) => {
            let d = '';
            let pen = false;
            s.values.forEach((v, i) => {
              if (v == null) {
                pen = false;
                return;
              }
              d += `${pen ? 'L' : 'M'}${x(i)},${y(v)} `;
              pen = true;
            });
            return (
              <G key={s.key}>
                <Path d={d} stroke={s.color} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
                {n <= 31 &&
                  s.values.map((v, i) =>
                    v == null ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={3} fill={s.color} />,
                  )}
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

/** Stacked bar chart that fits its width (production history). */
export function StackedBars({
  labels,
  stacks,
  colors: partColors,
  height = 200,
}: {
  labels: string[];
  stacks: number[][];
  colors: string[];
  height?: number;
}) {
  const [w, setW] = useState(0);
  const bottom = 22;
  const top = 8;
  const n = stacks.length;
  const max = Math.max(0.001, ...stacks.map((parts) => parts.reduce((a, b) => a + b, 0)));
  const slot = n > 0 ? w / n : 0;
  const barW = Math.max(2, slot * 0.7);
  const plotH = height - top - bottom;
  const labelEvery = Math.max(1, Math.ceil(n / 7));

  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {stacks.map((parts, i) => {
            const x = i * slot + (slot - barW) / 2;
            const heights = parts.map((v) => (v / max) * plotH);
            const tops = heights.map((_, k) => heights.slice(0, k + 1).reduce((a, b) => a + b, 0));
            return (
              <G key={i}>
                {parts.map((_, k) => {
                  const h = heights[k];
                  return (
                    <Rect
                      key={k}
                      x={x}
                      y={top + plotH - tops[k]}
                      width={barW}
                      height={Math.max(0, h)}
                      fill={partColors[k]}
                      rx={k === parts.length - 1 ? Math.min(3, barW / 2) : 0}
                    />
                  );
                })}
                {(i % labelEvery === 0 || i === n - 1) && (
                  <SvgText x={x + barW / 2} y={height - 6} fill={colors.faint} fontSize={10} textAnchor="middle">
                    {labels[i]}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

/** Donut chart. */
export function Donut({
  parts,
  size = 160,
  thickness = 22,
}: {
  parts: { value: number; color: string }[];
  size?: number;
  thickness?: number;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const lengths = parts.map((p) => (p.value / total) * c);
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <Svg width={size} height={size}>
      <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface2} strokeWidth={thickness} fill="none" />
        {parts.map((p, i) => (
          <Circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={p.color}
            strokeWidth={thickness}
            fill="none"
            strokeDasharray={`${lengths[i]} ${c - lengths[i]}`}
            strokeDashoffset={-offsets[i]}
          />
        ))}
      </G>
    </Svg>
  );
}
