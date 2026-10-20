import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { startHref, useAppGate } from '@ivy/core/appGate';
import { queryClient } from '@ivy/core/query';
import { useAppStarted, useAppTheme } from '@ivy/core/startup';
import { AppLockGate } from '@ivy/features/app-lock/AppLockGate';
import { useFern } from '@ivy/fern/ui';
import { FernRoot } from '@ivy/fern/ui/FernRoot';
import { fernModeOf } from '@ivy/fern/ui/theme/FernTheme';
import { fernFontAssets } from '@ivy/fern/ui/theme/fonts';

// Keep the native splash screen until the app has started and the fonts are loaded.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** A deep link straight to a screen (e.g. add transaction) keeps Main below it, so back lands on Main. */
export const unstable_settings = { anchor: 'main' };

/**
 * Root layout: the app start (`@ivy/core/startup`: database, followers, reminders) and the fonts behind the splash
 * screen, then the providers (safe area, Fern theme from the settings / system, app lock) around the screen stack.
 * One route file per screen (paths and arguments: `Routes` in src/navigation/Screens.ts); covered screens are frozen.
 * Deep links are mapped to routes in `+native-intent.tsx`.
 *
 * Which screens are reachable follows `useAppGate` (disclaimer → onboarding → app): when a flag changes, Expo Router
 * leaves the screens whose guard turned false and goes to `redirectTo`. Import / CSV import are open in every state
 * (onboarding's "import backup" and Settings both use them).
 */
export default function RootLayout(): ReactNode {
  const started = useAppStarted();
  const [fontsLoaded, fontError] = useFonts(fernFontAssets);
  const ready = started && (fontsLoaded || fontError != null);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  return (
    <QueryClientProvider client={queryClient}>
      {ready && (
        <SafeAreaProvider>
          <ThemedRoot>
            <View style={{ flex: 1 }}>
              <AppLockGate>
                <ScreenStack />
              </AppLockGate>
            </View>
          </ThemedRoot>
        </SafeAreaProvider>
      )}
    </QueryClientProvider>
  );
}

/** Fern theme: the running theme (saved, else the system's), following the system for "auto". */
function ThemedRoot({ children }: { children?: ReactNode }): ReactNode {
  const { theme, systemDark } = useAppTheme();
  return <FernRoot mode={fernModeOf(theme, systemDark)}>{children}</FernRoot>;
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
