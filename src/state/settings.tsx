import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Unit } from '@/lib/prices';

export type ChartView = 'list' | 'bars' | 'line';

export type Settings = {
  vat: boolean;
  unit: Unit;
  hourly: boolean;
  view: ChartView;
  /** Price alerts ("cheap starts" / "expensive starts") */
  alertsOn: boolean;
  /** s/kWh incl. VAT */
  cheapBelow: number;
  /** s/kWh incl. VAT */
  expensiveAbove: number;
  /** Planner reminder lead time in minutes */
  reminderMin: number;
};

export const DEFAULT_SETTINGS: Settings = {
  vat: true,
  unit: 'ckwh',
  hourly: true,
  view: 'list',
  alertsOn: false,
  cheapBelow: 5,
  expensiveAbove: 15,
  reminderMin: 10,
};

const KEY = 'electro:settings:v1';

/** Read settings from storage (also used by the background task). */
export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? (JSON.parse(raw) as Partial<Settings>) : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

type Ctx = { settings: Settings; ready: boolean; update: (patch: Partial<Settings>) => void };
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
  }, [settings, ready]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, ready, update }}>{children}</SettingsContext.Provider>
  );
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
