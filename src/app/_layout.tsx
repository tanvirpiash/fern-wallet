import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { useFern } from '@ivy/fern/ui';
import { RootActivityHost } from '@ivy/wallet/RootActivity';

/**
 * Expo Router root layout = the ported `RootActivity` window (src/wallet/RootActivity.tsx) around the screen stack.
 * One route file per screen (paths and arguments: `Routes` in src/navigation/Screens.ts); covered screens are frozen.
 */
export default function RootLayout(): ReactNode {
  return (
    <RootActivityHost>
      <ScreenStack />
    </RootActivityHost>
  );
}

function ScreenStack(): ReactNode {
  const { colors } = useFern();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        freezeOnBlur: true,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
