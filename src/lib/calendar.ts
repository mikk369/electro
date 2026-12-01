import type { PricePoint } from '@/api/elering';
import { convert, toSlots } from '@/lib/prices';
import { formatHM } from '@/lib/time';

export type CalEvent = { start: number; end: number; title: string; description?: string };

/** Open a calendar file with these events; iPhone shows "Add to Calendar". */
export function addToCalendar(events: CalEvent[], alarmMin: number): void {
  const ev = events.map((e) => ({ s: e.start, e: e.end, t: e.title, d: e.description }));
  const url = `/api/ics?alarm=${alarmMin}&ev=${encodeURIComponent(JSON.stringify(ev))}`;
  window.open(url, '_blank');
}

/**
 * Upcoming cheap (< cheapBelow) and expensive (> expensiveAbove) periods,
 * from hourly prices. Thresholds are s/kWh incl. VAT.
 */
export function pricePeriods(
  points: PricePoint[],
  cheapBelow: number,
  expensiveAbove: number,
  from: number,
): (CalEvent & { kind: 'cheap' | 'expensive'; avg: number })[] {
  const slots = toSlots(points, true).filter((s) => s.end > from);
  const levelOf = (eurMwh: number) => {
    const c = convert(eurMwh, 'ckwh', true);
    return c < cheapBelow ? 'cheap' : c > expensiveAbove ? 'expensive' : null;
  };

  const out: (CalEvent & { kind: 'cheap' | 'expensive'; avg: number })[] = [];
  let i = 0;
  while (i < slots.length) {
    const kind = levelOf(slots[i].price);
    if (!kind) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < slots.length && levelOf(slots[j + 1].price) === kind) j++;
    const run = slots.slice(i, j + 1);
    const avg = convert(run.reduce((a, s) => a + s.price, 0) / run.length, 'ckwh', true);
    const start = Math.max(slots[i].start, from);
    out.push({
      kind,
      avg,
      start,
      end: slots[j].end,
      title: kind === 'cheap' ? '🟢 Soodne elekter' : '🔴 Kallis elekter',
      description: `${formatHM(start)}–${formatHM(slots[j].end)}, keskmine ${avg.toFixed(2)} s/kWh (koos KM-ga). Electro`,
    });
    i = j + 1;
  }
  return out;
}
