import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { fetchPrices, type PriceData } from '@/api/elering';
import { dayStart } from '@/lib/time';

const REFRESH_MS = 10 * 60 * 1000;

type Result = { data: PriceData; error: null } | { data: null; error: string };

/** Fetch today's + tomorrow's prices (Tallinn days). Never throws. */
function getPrices(): Promise<Result> {
  const now = Date.now();
  return fetchPrices(dayStart(now), dayStart(now, 2)).then(
    (data) => ({ data, error: null }),
    (e: unknown) => ({ data: null, error: e instanceof Error ? e.message : String(e) }),
  );
}

/** Today's + tomorrow's prices, refreshed every 10 min and when the app comes to the foreground. */
export function usePrices() {
  const [data, setData] = useState<PriceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((r: Result) => {
    if (r.data) setData(r.data); // keep old data on error
    setError(r.error);
    setLoading(false);
  }, []);

  /** User-triggered refresh (pull-to-refresh / retry) that shows a spinner. */
  const reload = useCallback(() => {
    setLoading(true);
    getPrices().then(apply);
  }, [apply]);

  useEffect(() => {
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

  return { data, error, loading, reload };
}

/** Current time, updated every `intervalMs`. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
