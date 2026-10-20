import * as Application from 'expo-application';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import * as StoreReview from 'expo-store-review';
import { type ReactNode, useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { appContext } from '@ivy/android/content/Context';
import { Toast } from '@ivy/android/widget/Toast';
import { isSystemInDarkTheme } from '@ivy/compose/platform';
import { composable, CompositionLocalProvider } from '@ivy/compose/runtime';
import type { RootScreen } from '@ivy/domain/RootScreen';
import { FernRoot } from '@ivy/fern/ui/FernRoot';
import { fernModeOf } from '@ivy/fern/ui/theme/FernTheme';
import { fernFontAssets } from '@ivy/fern/ui/theme/fonts';
import { dismissCustomerJourneyCard } from '@ivy/features/home/logic/customerJourney';
import { Constants } from '@ivy/legacy/Constants';
import { LocalRootScreen } from '@ivy/legacy/IvyComposeApp';
import { sendToCrashlytics } from '@ivy/legacy/utils/FirebaseExt';
import { ensureAppRuntime } from './IvyAndroidApp';
import { AppLockGate } from '@ivy/features/app-lock/AppLockGate';
import { followAppGate } from '@ivy/core/appGate';
import { shareFile } from '@ivy/core/files';
import { followAppLock } from '@ivy/features/app-lock/appLock';
import { cleanUpLegacyWork } from '@ivy/core/background/legacyWorkCleanup';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { followTransactionReminders, scheduleTransactionReminders } from '@ivy/features/reminder/transactionReminder';
import { queryScalar } from '@ivy/core/db/database';
import { Theme } from '@ivy/base/legacy/Theme';
import { connectQueryInvalidation } from '@ivy/core/query';
import { initStartDayOfMonth, setTheme, useAppContext } from '@ivy/core/appContext';

/**
 * NOTE(port): `@AndroidEntryPoint class RootActivity : AppCompatActivity(), RootScreen` is split in two:
 *  - the `RootActivity` class below keeps the activity's fields and methods 1:1 (injected singletons, launchers,
 *    pickers, lifecycle callbacks, the `RootScreen` implementation);
 *  - `RootActivityHost` (mounted by the Expo Router root layout `src/app/_layout.tsx`) is the activity window: it runs the process/activity start
 *    (`ensureAppRuntime()` = IvyAndroidApp.onCreate, fonts, splash), wires the Android callbacks to their RN
 *    sources (`AppState` -> onResume/onPause/onWindowFocusChanged, `BackHandler` -> onBackPressed, `Linking` ->
 *    launch intent) and renders `setContent { … }`.
 * UI is fresh (Fern): no `IvyUI`/`IvyMaterial3Theme`; the composition locals screens need are provided directly.
 */

// expo-splash-screen: keep the native splash until the runtime + fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

// @AndroidEntryPoint
// @Suppress("TooManyFunctions")
export class RootActivity implements RootScreen {
  /**
   * NOTE(port): the `@Inject lateinit var` fields are gone: the app context is `@ivy/core/appContext`, time is
   * `@ivy/core/time/*`, and the date / time / file pickers are awaitable functions (`@ivy/core/time/pickers`,
   * `@ivy/core/files`) instead of `ivyContext` callbacks set up in `onCreate`.
   */
  static create(): RootActivity {
    return new RootActivity();
  }

  // private fun isDarkThemeEnabled(ivyDesign, systemDarkTheme) — NOTE(port): replaced by Fern's `fernModeOf(theme,
  // systemDark)` (same mapping: LIGHT -> light, DARK/AMOLED_DARK -> dark, else system).

  // NOTE(port): the app lock (inactivity, FLAG_SECURE on blur, biometric prompt) is `src/features/app-lock`.

  // NOTE(port): Kotlin `onBackPressed()` asked the app's `Navigation` first. Expo Router handles the back button now
  // (user decision); only the locked app is left — `super.onBackPressed()` finishes the activity (`ExitOnBack` in
  // `AppLockedGate`).

  /** NOTE(port): `startActivity(ACTION_VIEW)` -> `Linking.openURL`; failures show the same Toast. */
  // @Suppress("TooGenericExceptionCaught", "PrintStackTrace")
  openUrlInBrowser(url: string): void {
    Linking.openURL(url).catch((e: unknown) => {
      console.error(e);
      sendToCrashlytics(
        e instanceof Error ? e : new Error(String(e)),
        'Cannot open URL in browser, intent not supported.',
      );
      Toast.makeText(appContext, `No browser app found. Visit manually: ${url}`, Toast.LENGTH_LONG).show();
    });
  }

  /** NOTE(port): ACTION_SEND text/plain chooser -> React Native `Share`. */
  shareIvyWallet(): void {
    Share.share({ message: Constants.URL_IVY_WALLET_GOOGLE_PLAY }).catch((e: unknown) => console.error(e));
  }

  // @Suppress("SwallowedException")
  openGooglePlayAppPage(appId: string): void {
    Linking.openURL(`market://details?id=${appId}`).catch(() => {
      Linking.openURL(`https://play.google.com/store/apps/details?id=${appId}`).catch((e: unknown) => console.error(e));
    });
  }

  shareCSVFile(fileUri: string): void {
    void shareFile(fileUri, 'text/csv');
  }

  shareZipFile(fileUri: string): void {
    void shareFile(fileUri, 'application/zip');
  }

  get isDebug(): boolean {
    return __DEV__;
  }

  get buildVersionName(): string {
    return Application.nativeApplicationVersion ?? '';
  }

  get buildVersionCode(): number {
    return Number(Application.nativeBuildVersion ?? 0);
  }

  /** NOTE(port): Play Core `ReviewManager` -> expo-store-review (in-app review flow on Android). */
  reviewIvyWallet(dismissReviewCard: boolean): void {
    const packageName = appContext.packageName;
    StoreReview.isAvailableAsync()
      .then((available) => {
        if (available) {
          return StoreReview.requestReview().then(() => {
            // The flow has finished. The API does not indicate whether the user
            // reviewed or not, or even whether the review dialog was shown. Thus, no
            // matter the result, we continue our app flow.
            if (dismissReviewCard) {
              // Kotlin `customerJourneyLogic.dismissCard(CustomerJourneyCardsProvider.rateUsCard())`
              dismissCustomerJourneyCard('rate_us');
            }

            this.openGooglePlayAppPage(packageName);
          });
        } else {
          this.openGooglePlayAppPage(packageName);
        }
      })
      .catch(() => this.openGooglePlayAppPage(packageName));
  }
}

/**
 * The app root (`src/app/_layout.tsx`, around the screen stack): process + activity start, then `RootActivityContent`. Renders nothing while the
 * native splash screen is still shown.
 */
export function RootActivityHost({ children }: { children?: ReactNode }): ReactNode {
  const [fontsLoaded, fontError] = useFonts(fernFontAssets);
  const [started, setStarted] = useState<{ activity: RootActivity } | null>(null);

  useEffect(() => {
    let cancelled = false;
    connectQueryInvalidation();
    followAppGate();
    followAppLock();
    followTransactionReminders(() => prefs.getBoolean(PrefKey.onboardingCompleted, false));
    cleanUpLegacyWork().catch((e: unknown) => console.warn('[startup] legacy work cleanup failed', e));
    ensureAppRuntime()
      .then(() => {
        // the database is open from here on
        if (prefs.getBoolean(PrefKey.onboardingCompleted, false)) {
          scheduleTransactionReminders().catch((e: unknown) => console.warn('[startup] reminder scheduling failed', e));
        }
        if (cancelled) return;
        setStarted({ activity: RootActivity.create() });
      })
      .catch((e: unknown) => console.error('[RootActivity] start failed', e));
    return () => {
      cancelled = true;
    };
  }, []);

  const ready = started != null && (fontsLoaded || fontError != null);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;
  return <RootActivityContent activity={started.activity}>{children}</RootActivityContent>;
}

/** `setContent { … }` + the activity callbacks. */
const RootActivityContent = composable(function RootActivityContent({
  activity,
  children,
}: {
  activity: RootActivity;
  /** The Expo Router screen stack (root layout). */
  children?: ReactNode;
}): ReactNode {
  const isSystemInDarkThemeValue = isSystemInDarkTheme();
  const theme = useAppContext((s) => s.theme);

  // Kotlin `RootViewModel.start`: the saved theme (else the system's) and the period's start day. The first screen
  // follows `useAppGate` (root layout guards); deep links are routes (`src/app/+native-intent.tsx`).
  useEffect(() => {
    void loadTheme(isSystemInDarkThemeValue);
  }, [isSystemInDarkThemeValue]);

  return (
    <SafeAreaProvider>
      <CompositionLocalProvider values={[LocalRootScreen.provides(activity)]}>
        <FernRoot mode={fernModeOf(theme, isSystemInDarkThemeValue)}>
          <View style={{ flex: 1 }}>
            <AppLockGate>{children}</AppLockGate>
          </View>
        </FernRoot>
      </CompositionLocalProvider>
    </SafeAreaProvider>
  );
});

/** The saved theme (else the system's) and the stored start day of the month into the app context. */
async function loadTheme(systemDarkMode: boolean): Promise<void> {
  const saved = await queryScalar<string>('SELECT theme FROM settings LIMIT 1');
  const theme = (saved != null && (Object.values(Theme) as string[]).includes(saved) ? saved : null) as Theme | null;
  setTheme(theme ?? (systemDarkMode ? Theme.DARK : Theme.LIGHT));
  initStartDayOfMonth();
}
