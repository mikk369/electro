/** Same-origin proxy to https://dashboard.elering.ee/api (see src/app/api/elering). */
export const BASE = '/api/elering';

export const COUNTRIES = ['ee', 'lv', 'lt', 'fi'] as const;
export type Country = (typeof COUNTRIES)[number];

/** One exchange price point. `ts` is the slot start in ms, `price` is €/MWh without VAT. */
export type PricePoint = { ts: number; price: number };
export type PriceData = Record<Country, PricePoint[]>;

type RawPrice = { timestamp: number; price: number };
type RawResponse = { success: boolean; data: Partial<Record<Country, RawPrice[]>> };

/** Fetch Nord Pool prices for [startMs, endMs). */
export async function fetchPrices(startMs: number, endMs: number): Promise<PriceData> {
  const url =
    `${BASE}/nps/price?start=${new Date(startMs).toISOString()}` +
    `&end=${new Date(endMs - 1).toISOString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Elering HTTP ${res.status}`);
  const json = (await res.json()) as RawResponse;
  if (!json.success) throw new Error('Elering API error');

  const result = {} as PriceData;
  for (const c of COUNTRIES) {
    result[c] = (json.data[c] ?? [])
      .map((p) => ({ ts: p.timestamp * 1000, price: p.price }))
      .filter((p) => p.ts >= startMs && p.ts < endMs)
      .sort((a, b) => a.ts - b.ts);
  }
  return result;
}
