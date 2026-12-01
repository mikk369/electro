import { useEffect, useState } from 'react';

/** Current time, updated every `intervalMs`. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

type AsyncState<T> = { key: string; data: T | null; error: string | null };

/**
 * Run an async loader whenever `key` changes. `loading` is true until the
 * result for the current key has arrived.
 */
export function useAsync<T>(load: () => Promise<T>, key: string) {
  const [res, setRes] = useState<AsyncState<T> | null>(null);

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => {
        if (alive) setRes({ key, data, error: null });
      },
      (e: unknown) => {
        if (alive) setRes({ key, data: null, error: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      alive = false;
    };
    // `load` is recreated every render; `key` describes its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = res?.key === key ? res : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: !current };
}
