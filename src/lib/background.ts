import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { fetchPrices } from '@/api/elering';
import { scheduleAlerts } from '@/lib/alerts';
import { dayStart } from '@/lib/time';
import { reloadWidgets } from '@/lib/widget';
import { loadSettings } from '@/state/settings';

const TASK = 'electro-refresh-prices';

// Must be defined at module scope so it exists when iOS wakes the app in the background.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(TASK, async () => {
    try {
      const now = Date.now();
      const data = await fetchPrices(dayStart(now), dayStart(now, 2));
      await scheduleAlerts(data.ee, await loadSettings());
      reloadWidgets();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Ask the OS to refresh prices periodically (tomorrow's prices arrive ~14:00).
 * iOS decides when it actually runs; not available in Expo Go.
 */
export async function registerBackgroundRefresh(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 60 });
  } catch {
    // Expo Go / restricted: the app still refreshes whenever it is opened.
  }
}
