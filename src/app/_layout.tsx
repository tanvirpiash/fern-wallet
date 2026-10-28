import { QueryClientProvider } from '@tanstack/react-query';
import { type ErrorBoundaryProps, Stack, useIsFocused } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useEffect } from 'react';
import { useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { startHref, useAppGate } from '@fern/core/appGate';
import { queryClient } from '@fern/core/query';
import { t } from '@fern/core/i18n';
import { type AppStart, useAppStarted, useAppTheme } from '@fern/core/startup';
import { AppLockGate } from '@fern/features/app-lock/AppLockGate';
import { EmptyState, Icons, OverlayGate, useFern } from '@fern/fern/ui';
import { DateTimeDialogs } from '@fern/fern/ui/dateTimeDialogs';
import { FernRoot } from '@fern/fern/ui/FernRoot';
import { fernModeOf } from '@fern/fern/ui/theme/FernTheme';
import { ScreenError } from '@fern/navigation/ScreenError';

// Keep the native splash screen until the app has started (the fonts are embedded: `expo-font` plugin in app.json);
// then a short fade (default 400 ms).
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 150 });

/** A deep link straight to a screen (e.g. add transaction) keeps Main below it, so back lands on Main. */
export const unstable_settings = { anchor: 'main' };

/**
 * Root layout: the app start (`@fern/core/startup`: database, followers, reminders) behind the splash screen, then
 * the providers (safe area, Fern theme from the settings / system, app lock) around the screen stack.
 * One route file per screen (paths and arguments: `Routes` in src/navigation/Screens.ts); covered screens are frozen.
 * Deep links are mapped to routes in `+native-intent.tsx`. A failed start (e.g. the database can't be opened) shows
 * an error with "Try again" instead of the splash screen.
 *
 * Which screens are reachable follows `useAppGate` (disclaimer → onboarding → app): when a flag changes, Expo Router
 * leaves the screens whose guard turned false and goes to `redirectTo`. Import / CSV import / Drive backup are open in
 * every state (onboarding's "import backup" / "restore from Google Drive" and Settings both use them).
 */
export default function RootLayout(): ReactNode {
  const start = useAppStarted();
  const ready = start.status === 'started';
  const failed = start.status === 'failed';

  useEffect(() => {
    if (ready || failed) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, failed]);

  if (start.status === 'failed') return <StartFailed start={start} />;

  return (
    <QueryClientProvider client={queryClient}>
      {ready && (
        <SafeAreaProvider>
          <ThemedRoot>
            <View style={{ flex: 1 }}>
              <AppLockGate>
                <ScreenStack />
                {/* inside the gate: hidden while locked, like the screens' sheets and dialogs */}
                <DateTimeDialogs />
              </AppLockGate>
            </View>
          </ThemedRoot>
        </SafeAreaProvider>
      )}
    </QueryClientProvider>
  );
}

/** The start failed: the error and "Try again" (system theme — the saved one lives in the database). */
function StartFailed({ start }: { start: Extract<AppStart, { status: 'failed' }> }): ReactNode {
  const detail = start.error instanceof Error ? start.error.message : String(start.error);
  return (
    <FatalError title={t('start_failed_title')} message={t('start_failed_message', detail)} onRetry={start.retry} />
  );
}

/**
 * Last resort: an error outside a screen (the layout, a provider) replaces the app with the error and "Try again".
 * A screen's own error stays in that screen (`ScreenError`, the stack's screen error boundary).
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps): ReactNode {
  console.error('[app] render failed', error);
  return (
    <FatalError
      title={t('screen_error_title')}
      message={t('screen_error_message', error.message || String(error))}
      onRetry={() => void retry()}
    />
  );
}

function FatalError({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }): ReactNode {
  const systemDark = useColorScheme() === 'dark';
  return (
    <SafeAreaProvider>
      <FernRoot mode={systemDark ? 'dark' : 'light'}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            icon={Icons.Error}
            title={title}
            message={message}
            action={t('start_failed_retry')}
            onAction={onRetry}
          />
        </View>
      </FernRoot>
    </SafeAreaProvider>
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
    <Stack
      screenOptions={{ headerShown: false, freezeOnBlur: true, contentStyle: { backgroundColor: colors.bg } }}
      screenLayout={({ children }) => <ScreenOverlays>{children}</ScreenOverlays>}
      unstable_screenErrorBoundary={ScreenError}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="import" />
      <Stack.Screen name="csv" />
      <Stack.Screen name="drive-backup" />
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

/**
 * A screen's sheets and dialogs show only while it is the focused screen: they are RN `Modal`s (own windows), so one
 * left open stayed on top of a screen pushed over its screen (e.g. a deep link to "add expense" while the
 * "New account" sheet was open) and didn't come back intact. They reappear when the screen is shown again.
 */
function ScreenOverlays({ children }: { children?: ReactNode }): ReactNode {
  return <OverlayGate hidden={!useIsFocused()}>{children}</OverlayGate>;
}
