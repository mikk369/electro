import { BASE } from '@/api/elering';
import { dayStart, tallinnParts } from '@/lib/time';

/** Estonian production at one moment, in MW. */
export type ProdPoint = {
  ts: number;
  total: number;
  renewable: number; // includes solar
  solar: number; // measured, or Elering forecast when not measured
  consumption: number | null;
};

type RawReal = {
  timestamp: number;
  production: number | null;
  production_renewable?: number | null;
  solar_energy_production?: number | null;
  consumption?: number | null;
};
type RawPlan = { timestamp: number; solar_energy_forecast?: number | null };
type RawResponse = { success: boolean; data: { real: RawReal[]; plan: RawPlan[] } };

export async function fetchProduction(startMs: number, endMs: number): Promise<ProdPoint[]> {
  const url =
    `${BASE}/system/with-plan?start=${new Date(startMs).toISOString()}` +
    `&end=${new Date(endMs - 1).toISOString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Elering HTTP ${res.status}`);
  const json = (await res.json()) as RawResponse;
  if (!json.success) throw new Error('Elering API error');

  const solarPlan = new Map(json.data.plan.map((p) => [p.timestamp, p.solar_energy_forecast ?? null]));

  return json.data.real
    .filter((r) => r.production != null && r.timestamp * 1000 >= startMs && r.timestamp * 1000 < endMs)
    .map((r) => {
      const total = Math.max(0, r.production ?? 0);
      const renewable = Math.min(total, Math.max(0, r.production_renewable ?? 0));
      const solarRaw = r.solar_energy_production ?? solarPlan.get(r.timestamp) ?? 0;
      return {
        ts: r.timestamp * 1000,
        total,
        renewable,
        solar: Math.min(renewable, Math.max(0, solarRaw)),
        consumption: r.consumption ?? null,
      };
    })
    .sort((a, b) => a.ts - b.ts);
}

/** Split into the three shown categories (they add up to the total). */
export function breakdown(p: Pick<ProdPoint, 'total' | 'renewable' | 'solar'>) {
  return {
    solar: p.solar,
    renewable: p.renewable - p.solar,
    fossil: p.total - p.renewable,
  };
}

export type ProdAvg = { start: number; total: number; renewable: number; solar: number };

/** Average MW per period [bounds[i], bounds[i+1]). Periods without data are skipped. */
export function averageBy(points: ProdPoint[], bounds: number[]): ProdAvg[] {
  const out: ProdAvg[] = [];
  let i = 0;
  for (let b = 0; b < bounds.length - 1; b++) {
    let n = 0;
    const acc = { total: 0, renewable: 0, solar: 0 };
    while (i < points.length && points[i].ts < bounds[b + 1]) {
      if (points[i].ts >= bounds[b]) {
        acc.total += points[i].total;
        acc.renewable += points[i].renewable;
        acc.solar += points[i].solar;
        n++;
      }
      i++;
    }
    if (n > 0) {
      out.push({ start: bounds[b], total: acc.total / n, renewable: acc.renewable / n, solar: acc.solar / n });
    }
  }
  return out;
}

/** Today's production, averaged per hour. */
export async function todayHourly(): Promise<{ latest: ProdPoint | null; hours: ProdAvg[] }> {
  const now = Date.now();
  const start = dayStart(now);
  const points = await fetchProduction(start, dayStart(now, 1));
  const bounds = Array.from({ length: 26 }, (_, h) => start + h * 3_600_000);
  return { latest: points.at(-1) ?? null, hours: averageBy(points, bounds) };
}

export type DailyProd = ProdAvg & { label: string; gwh: { solar: number; renewable: number; fossil: number } };

/** Daily production for the last `days` days (energy in GWh). */
export async function dailyProduction(days: number): Promise<DailyProd[]> {
  const now = Date.now();
  const bounds = Array.from({ length: days + 1 }, (_, i) => dayStart(now, i - days + 1));
  const points = await fetchProduction(bounds[0], Math.min(bounds[days], now + 3_600_000));
  return averageBy(points, bounds).map((d) => {
    const hours = (dayStart(d.start, 1) - d.start) / 3_600_000;
    const parts = breakdown(d);
    const p = tallinnParts(d.start);
    return {
      ...d,
      label: `${p.day}.${p.month}`,
      gwh: {
        solar: (parts.solar * hours) / 1000,
        renewable: (parts.renewable * hours) / 1000,
        fossil: (parts.fossil * hours) / 1000,
      },
    };
  });
}
