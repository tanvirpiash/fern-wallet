import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { startHref, useAppGate } from '@ivy/core/appGate';
import { queryClient } from '@ivy/core/query';
import { useFern } from '@ivy/fern/ui';
import { RootActivityHost } from '@ivy/wallet/RootActivity';

/** A deep link straight to a screen (e.g. add transaction) keeps Main below it, so back lands on Main. */
export const unstable_settings = { anchor: 'main' };

/**
 * Root layout: app start-up + providers (`RootActivityHost`) around the screen stack. One route file per screen
 * (paths and arguments: `Routes` in src/navigation/Screens.ts); covered screens are frozen.
 *
 * Which screens are reachable follows `useAppGate` (disclaimer → onboarding → app): when a flag changes, Expo Router
 * leaves the screens whose guard turned false and goes to `redirectTo`. Import / CSV import are open in every state
 * (onboarding's "import backup" and Settings both use them).
 */
export default function RootLayout(): ReactNode {
  return (
    <QueryClientProvider client={queryClient}>
      <RootActivityHost>
        <ScreenStack />
      </RootActivityHost>
    </QueryClientProvider>
  );
}

function ScreenStack(): ReactNode {
  const { colors } = useFern();
  const gate = useAppGate();
  const start = startHref(gate);
  return (
    <Stack screenOptions={{ headerShown: false, freezeOnBlur: true, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="import" />
      <Stack.Screen name="csv" />
      <Stack.Protected guard={!gate.disclaimerAccepted} redirectTo={start}>
        <Stack.Screen name="disclaimer" />
      </Stack.Protected>
      <Stack.Protected guard={gate.disclaimerAccepted && !gate.onboardingCompleted} redirectTo={start}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={gate.disclaimerAccepted && gate.onboardingCompleted} redirectTo={start}>
        <Stack.Screen name="main" />
        <Stack.Screen name="edit-transaction" />
        <Stack.Screen name="transactions" />
        <Stack.Screen name="edit-planned" />
        <Stack.Screen name="planned-payments" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="budgets" />
        <Stack.Screen name="loans" />
        <Stack.Screen name="loan-details" />
        <Stack.Screen name="balance" />
        <Stack.Screen name="report" />
        <Stack.Screen name="pie-chart" />
        <Stack.Screen name="search" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="drive-backup" />
        <Stack.Screen name="exchange-rates" />
        <Stack.Screen name="features" />
        <Stack.Screen name="attributions" />
      </Stack.Protected>
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="showcase" />
      </Stack.Protected>
    </Stack>
  );
}
