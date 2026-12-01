import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PricePoint } from '@/api/elering';
import { convert, toSlots } from '@/lib/prices';
import { formatHM } from '@/lib/time';
import type { Settings } from '@/state/settings';

const ALERT_PREFIX = 'alert-';
const PLAN_PREFIX = 'plan-';
const supported = Platform.OS !== 'web';

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

async function cancelByPrefix(prefix: string) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => n.identifier.startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

type Level = 'cheap' | 'normal' | 'expensive';

/**
 * (Re)schedule "cheap price starts" / "expensive price starts" notifications for
 * the known hourly prices. Thresholds are in s/kWh incl. VAT.
 */
export async function scheduleAlerts(points: PricePoint[], s: Settings): Promise<void> {
  if (!supported) return;
  await cancelByPrefix(ALERT_PREFIX);
  if (!s.alertsOn) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const slots = toSlots(points, true);
  const levelOf = (eurMwh: number): Level => {
    const c = convert(eurMwh, 'ckwh', true);
    if (c < s.cheapBelow) return 'cheap';
    if (c > s.expensiveAbove) return 'expensive';
    return 'normal';
  };
  const now = Date.now();

  for (let i = 1; i < slots.length; i++) {
    const level = levelOf(slots[i].price);
    if (level === 'normal' || level === levelOf(slots[i - 1].price) || slots[i].start <= now) continue;

    let j = i;
    while (j + 1 < slots.length && levelOf(slots[j + 1].price) === level) j++;
    const until = formatHM(slots[j].end);
    const price = convert(slots[i].price, 'ckwh', true).toFixed(2);

    await Notifications.scheduleNotificationAsync({
      identifier: `${ALERT_PREFIX}${slots[i].start}`,
      content:
        level === 'cheap'
          ? {
              title: '🟢 Soodne hind algab',
              body: `Kell ${formatHM(slots[i].start)} hind ${price} s/kWh, soodne kuni ${until}.`,
            }
          : {
              title: '🔴 Kallis hind algab',
              body: `Kell ${formatHM(slots[i].start)} hind ${price} s/kWh, kallis kuni ${until}.`,
            },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: slots[i].start },
    });
  }
}

/** Remind the user to start a device. Returns the time the reminder fires. */
export async function schedulePlanReminder(
  start: number,
  minutesBefore: number,
  body: string,
): Promise<number> {
  const fireAt = Math.max(Date.now() + 5_000, start - minutesBefore * 60_000);
  await Notifications.scheduleNotificationAsync({
    identifier: `${PLAN_PREFIX}${start}`,
    content: { title: '⏰ Aeg seade käivitada', body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
  });
  return fireAt;
}

export type PlanReminder = { id: string; start: number; body: string };

export async function listPlanReminders(): Promise<PlanReminder[]> {
  if (!supported) return [];
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all
    .filter((n) => n.identifier.startsWith(PLAN_PREFIX))
    .map((n) => ({
      id: n.identifier,
      start: Number(n.identifier.slice(PLAN_PREFIX.length)),
      body: n.content.body ?? '',
    }))
    .sort((a, b) => a.start - b.start);
}

export function cancelReminder(id: string) {
  return Notifications.cancelScheduledNotificationAsync(id);
}

export function sendTestNotification() {
  return Notifications.scheduleNotificationAsync({
    content: { title: '⚡ Electro', body: 'Teavitused töötavad!' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2 },
  });
}
