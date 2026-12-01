import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { fetchPrices, type PriceData } from '@/api/elering';
import { dayStart } from '@/lib/time';

const REFRESH_MS = 10 * 60 * 1000;
const CACHE_KEY = 'electro:prices:v1';

type Result = { data: PriceData; error: null } | { data: null; error: string };

/** Fetch today's + tomorrow's prices (Tallinn days) and remember them for offline use. Never throws. */
function getPrices(): Promise<Result> {
  const now = Date.now();
  return fetchPrices(dayStart(now), dayStart(now, 2)).then(
    (data) => {
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data)).catch(() => {});
      return { data, error: null };
    },
    (e: unknown) => ({ data: null, error: e instanceof Error ? e.message : String(e) }),
  );
}

/** Last successfully loaded prices (localStorage on the web). */
function getCachedPrices(): Promise<PriceData | null> {
  return AsyncStorage.getItem(CACHE_KEY).then(
    (raw) => (raw ? (JSON.parse(raw) as PriceData) : null),
    () => null,
  );
}

type Ctx = { data: PriceData | null; error: string | null; loading: boolean; reload: () => void };
const PricesContext = createContext<Ctx | null>(null);

/** Shares today's + tomorrow's prices (all countries) with every screen. */
export function PricesProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PriceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((r: Result) => {
    if (r.data) setData(r.data); // keep old data on error
    setError(r.error);
    setLoading(false);
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    getPrices().then(apply);
  }, [apply]);

  useEffect(() => {
    // Show the last known prices immediately, then refresh from the network.
    getCachedPrices().then((cached) => {
      if (cached) setData((current) => current ?? cached);
    });
    const refresh = () => getPrices().then(apply);
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [apply]);

  return (
    <PricesContext.Provider value={{ data, error, loading, reload }}>{children}</PricesContext.Provider>
  );
}

export function usePrices(): Ctx {
  const ctx = useContext(PricesContext);
  if (!ctx) throw new Error('usePrices must be used inside PricesProvider');
  return ctx;
}
