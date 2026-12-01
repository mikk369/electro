import { Stack } from 'expo-router';

import { PricesProvider } from '@/state/prices';
import { SettingsProvider } from '@/state/settings';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SettingsProvider>
      <PricesProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            title: 'Electro',
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
      </PricesProvider>
    </SettingsProvider>
  );
}
