import type { PricePoint } from '@/api/elering';

export const VAT = 1.24; // Estonian VAT 24%
const HOUR = 3_600_000;

/** A time slot with a price in €/MWh (without VAT). */
export type Slot = { start: number; end: number; price: number };

export type Unit = 'ckwh' | 'mwh';

/** Turn raw points into slots; `hourly` averages 15-min prices into hours. */
export function toSlots(points: PricePoint[], hourly: boolean): Slot[] {
  if (points.length === 0) return [];
  const step = points.length > 1 ? points[1].ts - points[0].ts : HOUR;

  if (!hourly || step >= HOUR) {
    return points.map((p) => ({ start: p.ts, end: p.ts + step, price: p.price }));
  }

  const groups = new Map<number, number[]>();
  for (const p of points) {
    const h = p.ts - (p.ts % HOUR); // Tallinn offset is whole hours, so UTC hour = local hour
    const arr = groups.get(h);
    if (arr) arr.push(p.price);
    else groups.set(h, [p.price]);
  }
  return [...groups].map(([h, arr]) => ({
    start: h,
    end: h + HOUR,
    price: arr.reduce((a, b) => a + b, 0) / arr.length,
  }));
}

export function stats(slots: Slot[]) {
  if (slots.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const s of slots) {
    min = Math.min(min, s.price);
    max = Math.max(max, s.price);
    sum += s.price;
  }
  return { min, max, avg: sum / slots.length };
}

/** Cheapest continuous window of `durationMs`, starting at or after `fromMs`. */
export function cheapestWindow(slots: Slot[], durationMs: number, fromMs = 0) {
  const usable = slots.filter((s) => s.end > fromMs);
  if (usable.length === 0) return null;
  const slotLen = usable[0].end - usable[0].start;
  const n = Math.max(1, Math.round(durationMs / slotLen));
  if (usable.length < n) return null;

  let sum = 0;
  for (let i = 0; i < n; i++) sum += usable[i].price;
  let best = { i: 0, sum };
  for (let i = n; i < usable.length; i++) {
    sum += usable[i].price - usable[i - n].price;
    if (sum < best.sum) best = { i: i - n + 1, sum };
  }
  return {
    start: usable[best.i].start,
    end: usable[best.i + n - 1].end,
    avg: best.sum / n,
  };
}

/** Convert €/MWh (no VAT) to the display unit. */
export function convert(eurMwh: number, unit: Unit, vat: boolean): number {
  const v = vat ? eurMwh * VAT : eurMwh;
  return unit === 'ckwh' ? v / 10 : v;
}

export function unitLabel(unit: Unit): string {
  return unit === 'ckwh' ? 's/kWh' : '€/MWh';
}

/** 0 = cheap … 3 = expensive, based on s/kWh without VAT. */
export function priceLevel(eurMwh: number): 0 | 1 | 2 | 3 {
  const c = eurMwh / 10;
  if (c < 6) return 0;
  if (c < 10) return 1;
  if (c < 15) return 2;
  return 3;
}

/** Points with start in [from, to). */
export function sliceRange(points: PricePoint[], from: number, to: number): PricePoint[] {
  return points.filter((p) => p.ts >= from && p.ts < to);
}

export type Window = { start: number; end: number; avg: number };

/**
 * Every window of `n` consecutive slots that is still running at `from` and
 * starts before `latestStart`. Slots must be sorted and contiguous.
 */
export function windowsFrom(slots: Slot[], n: number, from: number, latestStart: number): Window[] {
  const out: Window[] = [];
  if (n < 1) return out;
  const prefix = [0];
  for (const s of slots) prefix.push(prefix[prefix.length - 1] + s.price);
  for (let i = 0; i + n <= slots.length; i++) {
    if (slots[i].end <= from) continue;
    if (slots[i].start >= latestStart) break;
    out.push({
      start: Math.max(slots[i].start, from),
      end: slots[i + n - 1].end,
      avg: (prefix[i + n] - prefix[i]) / n,
    });
  }
  return out;
}

/** Price of 1 kWh in euros. */
export function eurPerKwh(eurMwh: number, vat: boolean): number {
  return ((vat ? eurMwh * VAT : eurMwh) / 1000);
}
