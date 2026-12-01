import AsyncStorage from '@react-native-async-storage/async-storage';

import { COUNTRIES, fetchPrices, type Country, type PricePoint } from '@/api/elering';
import { dayStart, tallinnMidnight, tallinnParts } from '@/lib/time';

const HOUR = 3_600_000;
export const FIRST_YEAR = 2013;

/** Time-weighted price sum (weight = hours) for one period. */
type Agg = { sum: number; hours: number };
type Buckets = Record<Country, Agg[]>;

/** Average prices (€/MWh, no VAT) per period and country; null = no data. */
export type Series = { labels: string[]; values: Record<Country, (number | null)[]> };

/** Sum prices into the periods [bounds[i], bounds[i+1]), weighting each point by its duration. */
function bucketize(points: PricePoint[], bounds: number[]): Agg[] {
  const out = Array.from({ length: bounds.length - 1 }, () => ({ sum: 0, hours: 0 }));
  let b = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    while (b < out.length && p.ts >= bounds[b + 1]) b++;
    if (b >= out.length) break;
    if (p.ts < bounds[b]) continue;
    const next = points[i + 1]?.ts ?? p.ts + (i > 0 ? p.ts - points[i - 1].ts : HOUR);
    const w = Math.min(HOUR, next - p.ts) / HOUR; // 15-min point = 0.25 h
    out[b].sum += p.price * w;
    out[b].hours += w;
  }
  return out;
}

const avg = (a: Agg | undefined) => (a && a.hours > 0 ? a.sum / a.hours : null);

function toBuckets(data: Record<Country, PricePoint[]>, bounds: number[]): Buckets {
  const b = {} as Buckets;
  for (const c of COUNTRIES) b[c] = bucketize(data[c], bounds);
  return b;
}

const memory = new Map<number, Buckets>();

/** Monthly aggregates for one calendar year. Past years are cached on the device forever. */
async function yearMonthly(year: number): Promise<Buckets> {
  const cached = memory.get(year);
  if (cached) return cached;

  const isPast = year < tallinnParts(Date.now()).year;
  const key = `electro:hist:v1:${year}`;
  if (isPast) {
    const raw = await AsyncStorage.getItem(key).catch(() => null);
    if (raw) {
      const b = JSON.parse(raw) as Buckets;
      memory.set(year, b);
      return b;
    }
  }

  const bounds = Array.from({ length: 13 }, (_, m) => tallinnMidnight(year, m + 1, 1));
  const end = Math.min(bounds[12], dayStart(Date.now(), 2));
  const b = toBuckets(await fetchPrices(bounds[0], end), bounds);
  memory.set(year, b);
  if (isPast) AsyncStorage.setItem(key, JSON.stringify(b)).catch(() => {});
  return b;
}

/** Daily averages for the last `days` days (including today). */
export async function dailySeries(days: number): Promise<Series> {
  const now = Date.now();
  const bounds = Array.from({ length: days + 1 }, (_, i) => dayStart(now, i - days + 1));
  const b = toBuckets(await fetchPrices(bounds[0], bounds[days]), bounds);
  const values = {} as Series['values'];
  for (const c of COUNTRIES) values[c] = b[c].map(avg);
  return {
    labels: bounds.slice(0, -1).map((ms) => {
      const p = tallinnParts(ms);
      return `${p.day}.${p.month}`;
    }),
    values,
  };
}

const MONTHS_SHORT = ['jaan', 'veebr', 'märts', 'apr', 'mai', 'juuni', 'juuli', 'aug', 'sept', 'okt', 'nov', 'dets'];

/** Monthly averages for the last 12 months (including this month). */
export async function monthlySeries(): Promise<Series> {
  const { year, month } = tallinnParts(Date.now());
  const [prev, cur] = await Promise.all([yearMonthly(year - 1), yearMonthly(year)]);
  const labels: string[] = [];
  const values = {} as Series['values'];
  for (const c of COUNTRIES) values[c] = [];

  for (let k = 11; k >= 0; k--) {
    let m = month - 1 - k;
    let y = year;
    if (m < 0) {
      m += 12;
      y -= 1;
    }
    labels.push(`${MONTHS_SHORT[m]} ${String(y).slice(2)}`);
    for (const c of COUNTRIES) values[c].push(avg((y === year ? cur : prev)[c][m]));
  }
  return { labels, values };
}

/** Yearly averages from 2013 until now. Downloads one year at a time (cached). */
export async function yearlySeries(onProgress?: (year: number) => void): Promise<Series> {
  const { year: last } = tallinnParts(Date.now());
  const labels: string[] = [];
  const values = {} as Series['values'];
  for (const c of COUNTRIES) values[c] = [];

  for (let y = FIRST_YEAR; y <= last; y++) {
    onProgress?.(y);
    const b = await yearMonthly(y);
    labels.push(String(y));
    for (const c of COUNTRIES) {
      const total = b[c].reduce((acc, a) => ({ sum: acc.sum + a.sum, hours: acc.hours + a.hours }), {
        sum: 0,
        hours: 0,
      });
      values[c].push(avg(total));
    }
  }
  return { labels, values };
}
