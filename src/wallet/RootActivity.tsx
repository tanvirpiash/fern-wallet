import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Effect from 'effect/Effect';
import * as Application from 'expo-application';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import * as LocalAuthentication from 'expo-local-authentication';
import { getCalendars } from 'expo-localization';
import * as ScreenCapture from 'expo-screen-capture';
import * as Sharing from 'expo-sharing';
import * as SplashScreen from 'expo-splash-screen';
import * as StoreReview from 'expo-store-review';
import { requestPinWidget } from 'react-native-android-widget';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, BackHandler, Dimensions, PixelRatio, Share, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { appContext } from '@ivy/android/content/Context';
import { Intent } from '@ivy/android/content/Intent';
import { Toast } from '@ivy/android/widget/Toast';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { isSystemInDarkTheme } from '@ivy/compose/platform';
import { composable, CompositionLocalProvider, LaunchedEffect } from '@ivy/compose/runtime';
import { LocalIvyContext, LocalTimeConverter, LocalTimeFormatter, LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { RootScreen } from '@ivy/domain/RootScreen';
import { FernRoot } from '@ivy/fern/ui/FernRoot';
import { fernModeOf, useFern } from '@ivy/fern/ui/theme/FernTheme';
import { fernFontAssets } from '@ivy/fern/ui/theme/fonts';
import { DesignShowcase } from '@ivy/fern/showcase/DesignShowcase';
import { CustomerJourneyCardsProvider } from '@ivy/home/customerjourney/CustomerJourneyCardsProvider';
import { LocalDate, LocalTime } from '@ivy/java/time';
import { Constants } from '@ivy/legacy/Constants';
import { LocalRootScreen } from '@ivy/legacy/IvyComposeApp';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import {
  type ActivityResultLauncher,
  activityForResultLauncher,
  Intent as ActivityIntent,
  simpleActivityForResultLauncher,
} from '@ivy/legacy/utils/ActivityResultExt';
import { sendToCrashlytics } from '@ivy/legacy/utils/FirebaseExt';
import { R } from '@ivy/R';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { WalletBalanceWidgetReceiver } from '@ivy/widget/balance/WalletBalanceWidget';
import { AddTransactionWidget } from '@ivy/widget/transaction/AddTransactionWidget';
import { AddTransactionWidgetCompact } from '@ivy/widget/transaction/AddTransactionWidgetCompact';
import { ensureAppRuntime } from './IvyAndroidApp';
import { type AuthenticationCallback, RootViewModel } from './RootViewModel';
import { AppLockedScreen } from './ui/applocked/AppLockedScreen';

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
  /** NOTE(port): `@Inject lateinit var` fields -> resolved from the app runtime once, in `create()`. */
  private constructor(
    readonly ivyContext: IvyWalletCtx,
    readonly customerJourneyLogic: CustomerJourneyCardsProvider,
    readonly timeConverter: TimeConverter,
    readonly timeProvider: TimeProvider,
    readonly timeFormatter: TimeFormatter,
    readonly dateTimePicker: DateTimePicker,
    /**
     * `private val viewModel: RootViewModel by viewModels()`. NOTE(port): held by the activity, not by the shared
     * screen-scoped `viewModelStore`.
     */
    readonly viewModel: RootViewModel,
  ) {}

  static create(): RootActivity {
    return appRuntime().runSync(
      Effect.gen(function* () {
        return new RootActivity(
          yield* IvyWalletCtx.Tag,
          yield* CustomerJourneyCardsProvider.Tag,
          yield* TimeConverter.Tag,
          yield* TimeProvider.Tag,
          yield* TimeFormatter.Tag,
          yield* DateTimePicker.Tag,
          yield* RootViewModel.make,
        );
      }),
    );
  }

  /**
   * NOTE(port): Kotlin has a `lateinit var createFileLauncher` property and a `createFileLauncher()` function with the
   * same name (same for openFile); TS can't, so the properties are `_createFileLauncher` / `_openFileLauncher`.
   */
  private _createFileLauncher: ActivityResultLauncher<string> | null = null;
  private onFileCreated: (fileUri: string) => void = () => {};

  private _openFileLauncher: ActivityResultLauncher<void> | null = null;
  private onFileOpened: (fileUri: string) => void = () => {};

  /**
   * `onCreate(savedInstanceState)`: `enableEdgeToEdge()` (Expo apps are edge-to-edge already) + `setupApp()`.
   * `setContent { … }` is `RootActivityContent`.
   */
  onCreate(): void {
    const window = Dimensions.get('window');
    this.setScreenSize(window.width, window.height);
    this.setupApp();
  }

  /**
   * NOTE(port): `IvyUI`'s `BoxWithConstraints { ivyContext.screenWidth/screenHeight = maxWidth/maxHeight.roundToPx() }`
   * (legacy code reads them). Set from the window size in `onCreate`, then from the root layout (`ScreenSizeBox`).
   */
  setScreenSize(widthDp: number, heightDp: number): void {
    this.ivyContext.screenWidth = Math.round(widthDp * PixelRatio.get());
    this.ivyContext.screenHeight = Math.round(heightDp * PixelRatio.get());
  }

  private setupApp(): void {
    this.setupActivityForResultLaunchers();
    // WindowCompat.setDecorFitsSystemWindows(window, false) — NOTE(port): edge-to-edge is the Expo default.
    this.setupDatePicker();
    this.setupTimePicker();
    AddTransactionWidget.updateBroadcast(appContext);
    AddTransactionWidgetCompact.updateBroadcast(appContext);
    WalletBalanceWidgetReceiver.updateBroadcast(appContext);
  }

  // private companion object
  private static readonly MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;

  /**
   * NOTE(port): `MaterialDatePicker` -> the native Android date dialog (`DateTimePickerAndroid.open`, UTC like
   * MaterialDatePicker's selection). Positive button -> `onValueChange`; the cancel listeners -> `onDismiss` (the
   * native dialog reports cancel and the negative button the same way; Kotlin only listens to cancel).
   */
  private setupDatePicker(): void {
    this.ivyContext.onShowDatePicker = (minDate, maxDate, initialDate, onDatePicked) => {
      const selection =
        initialDate != null
          ? initialDate.toEpochDay() * RootActivity.MILLISECONDS_IN_DAY
          : LocalDate.now().toEpochDay() * RootActivity.MILLISECONDS_IN_DAY; // todayInUtcMilliseconds()

      const cancelListeners: (() => void)[] = [];

      if (minDate != null) {
        cancelListeners.push(() => onDatePicked(minDate));
      }

      if (maxDate != null) {
        cancelListeners.push(() => onDatePicked(maxDate));
      }

      if (initialDate != null) {
        cancelListeners.push(() => onDatePicked(initialDate));
      }

      DateTimePickerAndroid.open({
        mode: 'date',
        timeZoneName: 'UTC',
        value: new Date(selection),
        onValueChange: (_event, date) => {
          onDatePicked(LocalDate.ofEpochDay(Math.trunc(date.getTime() / RootActivity.MILLISECONDS_IN_DAY)));
        },
        onDismiss: () => {
          for (const listener of cancelListeners) listener();
        },
      });
    };
  }

  /** NOTE(port): `MaterialTimePicker` -> the native Android time dialog. */
  private setupTimePicker(): void {
    this.ivyContext.onShowTimePicker = (initialTime, onTimePicked) => {
      const nowLocal = initialTime ?? this.timeProvider.localTimeNow();
      // NOTE(port): `DateFormat.is24HourFormat(this)` -> the device calendar's 24h setting (expo-localization).
      const is24Hour = getCalendars()[0]?.uses24hourClock ?? false;

      const value = new Date();
      value.setHours(nowLocal.hour(), nowLocal.minute(), 0, 0);
      DateTimePickerAndroid.open({
        mode: 'time',
        is24Hour: is24Hour,
        value: value,
        onValueChange: (_event, date) => {
          onTimePicked(LocalTime.of(date.getHours(), date.getMinutes()).withSecond(0));
        },
      });
    };
  }

  // private fun isDarkThemeEnabled(ivyDesign, systemDarkTheme) — NOTE(port): replaced by Fern's `fernModeOf(theme,
  // systemDark)` (same mapping: LIGHT -> light, DARK/AMOLED_DARK -> dark, else system).

  private setupActivityForResultLaunchers(): void {
    this.createFileLauncher();

    this.openFileLauncher();
  }

  /** NOTE(port): ACTION_CREATE_DOCUMENT -> expo-file-system directory picker + createFile (ActivityResultExt). */
  private createFileLauncher(): void {
    this._createFileLauncher = activityForResultLauncher<string>(
      this,
      (_context, fileName) => ({
        action: ActivityIntent.ACTION_CREATE_DOCUMENT,
        // addCategory(Intent.CATEGORY_OPENABLE)
        type: 'application/csv',
        extras: { [ActivityIntent.EXTRA_TITLE]: fileName },
        // NOTE(port): `DocumentsContract.EXTRA_INITIAL_URI` (Downloads) isn't supported by the Expo picker.
      }),
      (_resultCode, intent) => {
        const data = intent?.data;
        if (data != null) {
          this.onFileCreated(data);
        }
      },
    );

    this.ivyContext.createNewFile = (fileName, onFileCreatedCallback) => {
      this.onFileCreated = onFileCreatedCallback;

      this._createFileLauncher?.launch(fileName);
    };
  }

  /** NOTE(port): ACTION_OPEN_DOCUMENT -> expo-document-picker (ActivityResultExt). */
  private openFileLauncher(): void {
    this._openFileLauncher = simpleActivityForResultLauncher(
      this,
      {
        action: ActivityIntent.ACTION_OPEN_DOCUMENT,
        // addCategory(Intent.CATEGORY_OPENABLE)
        type: '*/*',
      },
      (_resultCode, intent) => {
        const data = intent?.data;
        if (data != null) {
          this.onFileOpened(data);
        }
      },
    );

    this.ivyContext.openFile = (onFileOpenedCallback) => {
      this.onFileOpened = onFileOpenedCallback;

      this._openFileLauncher?.launch();
    };
  }

  /** NOTE(port): `window.setFlags/clearFlags(FLAG_SECURE)` -> expo-screen-capture. Fed by AppState 'blur'/'focus'. */
  onWindowFocusChanged(hasFocus: boolean): void {
    if (this.viewModel.isAppLockEnabled() && !hasFocus) {
      ScreenCapture.preventScreenCaptureAsync(RootActivity.SECURE_KEY).catch(() => undefined);
    } else {
      ScreenCapture.allowScreenCaptureAsync(RootActivity.SECURE_KEY).catch(() => undefined);
    }
  }

  private static readonly SECURE_KEY = 'RootActivity.FLAG_SECURE';

  onResume(): void {
    if (this.viewModel.isAppLockEnabled()) {
      this.viewModel.checkUserInactiveTimeStatus();
    }
  }

  onPause(): void {
    if (this.viewModel.isAppLockEnabled()) {
      this.viewModel.startUserInactiveTimeCounter();
    }
  }

  /**
   * NOTE(port): `BiometricPrompt` (BIOMETRIC_WEAK | DEVICE_CREDENTIAL, no confirmation) -> expo-local-authentication
   * `authenticateAsync`; its single result is mapped onto the callback (see `AuthenticationCallback`).
   */
  authenticateWithOSBiometricsModal(biometricPromptCallback: AuthenticationCallback): void {
    LocalAuthentication.authenticateAsync({
      promptMessage: appContext.getString(R.string.authentication_required),
      promptSubtitle: appContext.getString(R.string.authentication_required_description),
      biometricsSecurityLevel: 'weak',
      disableDeviceFallback: false,
      requireConfirmation: false,
    })
      .then((result) => {
        if (result.success) {
          biometricPromptCallback.onAuthenticationSucceeded(result);
        } else if (result.error === 'authentication_failed') {
          biometricPromptCallback.onAuthenticationFailed();
        } else {
          biometricPromptCallback.onAuthenticationError(biometricErrorCode(result.error), result.error);
        }
      })
      .catch((e: unknown) => {
        biometricPromptCallback.onAuthenticationError(BIOMETRIC_ERROR_VENDOR, String(e));
      });
  }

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

  /** NOTE(port): ACTION_SEND chooser with EXTRA_STREAM -> expo-sharing. */
  shareCSVFile(fileUri: string): void {
    Sharing.shareAsync(fileUri, { mimeType: 'text/csv' }).catch((e: unknown) => console.error(e));
  }

  shareZipFile(fileUri: string): void {
    Sharing.shareAsync(fileUri, { mimeType: 'application/zip' }).catch((e: unknown) => console.error(e));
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
              this.customerJourneyLogic.dismissCard(CustomerJourneyCardsProvider.rateUsCard());
            }

            this.openGooglePlayAppPage(packageName);
          });
        } else {
          this.openGooglePlayAppPage(packageName);
        }
      })
      .catch(() => this.openGooglePlayAppPage(packageName));
  }

  /** NOTE(port): `AppWidgetManager.requestPinAppWidget` -> react-native-android-widget `requestPinWidget`. */
  pinWidget(widget: { readonly widgetName: string }): void {
    requestPinWidget({ widgetName: widget.widgetName }).catch((e: unknown) => console.error(e));
  }

  /** NOTE(port): activity destroyed -> clear the activity-held ViewModel (`viewModels()` store). */
  onDestroy(): void {
    this.viewModel.clear();
  }
}

/** `BiometricPrompt.ERROR_*` codes for expo-local-authentication errors. */
const BIOMETRIC_ERROR_VENDOR = 8;

function biometricErrorCode(error: LocalAuthentication.LocalAuthenticationError): number {
  switch (error) {
    case 'not_available':
      return 1; // ERROR_HW_UNAVAILABLE
    case 'unable_to_process':
      return 2; // ERROR_UNABLE_TO_PROCESS
    case 'timeout':
      return 3; // ERROR_TIMEOUT
    case 'no_space':
      return 4; // ERROR_NO_SPACE
    case 'system_cancel':
    case 'app_cancel':
      return 5; // ERROR_CANCELED
    case 'lockout':
      return 7; // ERROR_LOCKOUT
    case 'user_cancel':
      return 10; // ERROR_USER_CANCELED
    case 'not_enrolled':
      return 11; // ERROR_NO_BIOMETRICS
    case 'user_fallback':
      return 13; // ERROR_NEGATIVE_BUTTON
    case 'passcode_not_set':
      return 14; // ERROR_NO_DEVICE_CREDENTIAL
    default:
      return BIOMETRIC_ERROR_VENDOR;
  }
}

/** Dev-only deep link that opens the Fern design-system showcase instead of the nav graph. */
function isShowcaseUrl(url: string | null): boolean {
  if (url == null) return false;
  const parsed = Linking.parse(url);
  return parsed.hostname === 'showcase' || parsed.path === 'showcase';
}

/**
 * The app root (`src/app/_layout.tsx`, around the screen stack): process + activity start, then `RootActivityContent`. Renders nothing while the
 * native splash screen is still shown.
 */
export function RootActivityHost({ children }: { children?: ReactNode }): ReactNode {
  const [fontsLoaded, fontError] = useFonts(fernFontAssets);
  const [started, setStarted] = useState<{ activity: RootActivity; initialUrl: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([ensureAppRuntime(), Linking.getInitialURL()])
      .then(([, initialUrl]) => {
        if (cancelled) return;
        const activity = RootActivity.create();
        activity.onCreate();
        setStarted({ activity, initialUrl });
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
  return (
    <RootActivityContent activity={started.activity} initialUrl={started.initialUrl}>
      {children}
    </RootActivityContent>
  );
}

/** `setContent { … }` + the activity callbacks. */
const RootActivityContent = composable(function RootActivityContent({
  activity,
  initialUrl,
  children,
}: {
  activity: RootActivity;
  initialUrl: string | null;
  /** The Expo Router screen stack (root layout). */
  children?: ReactNode;
}): ReactNode {
  const viewModel = activity.viewModel;
  const isSystemInDarkThemeValue = isSystemInDarkTheme();

  // the launch `intent`; NOTE(port): a deep link received while running (widget / shortcut / notification start with
  // FLAG_ACTIVITY_CLEAR_TASK relaunches the Kotlin activity) replaces it, which re-runs `viewModel.start` like a
  // relaunch would (same RootViewModel instance though, so the back stack isn't cleared).
  const [intent, setIntent] = useState(() => Intent.fromUrl(initialUrl));
  const [showcase, setShowcase] = useState(() => __DEV__ && isShowcaseUrl(initialUrl));

  LaunchedEffect([isSystemInDarkThemeValue, intent], () =>
    Effect.sync(() => {
      viewModel.start(isSystemInDarkThemeValue, intent);
    }),
  );

  // Activity callbacks — registered once for the window's lifetime.
  useEffect(() => {
    let lastState = AppState.currentState;
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && lastState !== 'active') activity.onResume();
      if (next === 'background' && lastState !== 'background') activity.onPause();
      lastState = next;
    });
    // Android-only window focus events
    const focusSub = AppState.addEventListener('focus', () => activity.onWindowFocusChanged(true));
    const blurSub = AppState.addEventListener('blur', () => activity.onWindowFocusChanged(false));
    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (__DEV__ && isShowcaseUrl(url)) {
        setShowcase(true);
      } else {
        setIntent(Intent.fromUrl(url));
      }
    });
    return () => {
      appStateSub.remove();
      focusSub.remove();
      blurSub.remove();
      urlSub.remove();
      activity.onDestroy();
    };
  }, [activity]);

  return (
    <SafeAreaProvider>
      <CompositionLocalProvider
        values={[
          LocalRootScreen.provides(activity),
          LocalIvyContext.provides(activity.ivyContext),
          LocalTimeConverter.provides(activity.timeConverter),
          LocalTimeProvider.provides(activity.timeProvider),
          LocalTimeFormatter.provides(activity.timeFormatter),
        ]}
      >
        <FernRoot mode={fernModeOf(activity.ivyContext.theme, isSystemInDarkThemeValue)}>
          <ScreenSizeBox onScreenSize={(w, h) => activity.setScreenSize(w, h)}>
            <AppLockedGate activity={activity}>{children}</AppLockedGate>
            {showcase && (
              <View style={StyleSheet.absoluteFill}>
                <DesignShowcase />
              </View>
            )}
          </ScreenSizeBox>
          <DateTimePickerContent dateTimePicker={activity.dateTimePicker} />
        </FernRoot>
      </CompositionLocalProvider>
    </SafeAreaProvider>
  );
});

/**
 * `when (appLocked) { null -> …; true -> AppLockedScreen; false -> NavigationRoot { IvyNavGraph(screen) } }` (the
 * screens are the Expo Router stack, `children`)
 *
 * NOTE(port): Expo Router needs its navigator mounted all the time, so the screen stack always renders and the
 * `null` / `true` branches cover it (hidden from accessibility) instead of replacing it.
 */
const AppLockedGate = composable(function AppLockedGate({
  activity,
  children,
}: {
  activity: RootActivity;
  children?: ReactNode;
}): ReactNode {
  const viewModel = activity.viewModel;
  const appLocked = viewModel.appLocked.value; // collectAsState()
  const { colors } = useFern();
  return (
    <>
      <View style={{ flex: 1 }} importantForAccessibility={appLocked === false ? 'auto' : 'no-hide-descendants'}>
        {children}
      </View>
      {appLocked === null && (
        // display nothing
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} />
      )}
      {appLocked === true && (
        <View style={StyleSheet.absoluteFill}>
          <ExitOnBack />
          <AppLockedScreen
            onShowOSBiometricsModal={() => {
              activity.authenticateWithOSBiometricsModal(viewModel.handleBiometricAuthResult());
            }}
            onContinueWithoutAuthentication={() => {
              viewModel.unlockApp();
            }}
          />
        </View>
      )}
    </>
  );
});

/** Kotlin `RootActivity.onBackPressed()` while locked: `super.onBackPressed()` → leave the app. */
function ExitOnBack(): null {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, []);
  return null;
}

/**
 * NOTE(port): `IvyUI`'s `BoxWithConstraints { ivyContext.screenWidth/screenHeight = maxWidth/maxHeight.roundToPx() }`
 * (legacy code reads them). Initialized from the window size, updated on layout.
 */
function ScreenSizeBox({
  onScreenSize,
  children,
}: {
  onScreenSize: (widthDp: number, heightDp: number) => void;
  children?: ReactNode;
}): ReactNode {
  return (
    <View style={{ flex: 1 }} onLayout={(e) => onScreenSize(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}>
      {children}
    </View>
  );
}

/**
 * `dateTimePicker.Content()` (Kotlin renders it inside `IvyMaterial3Theme`). NOTE(port): the injected
 * `AndroidDateTimePicker` already opens the native Android dialogs and renders no UI of its own, so it's kept as is.
 */
const DateTimePickerContent = composable(function DateTimePickerContent({
  dateTimePicker,
}: {
  dateTimePicker: DateTimePicker;
}): ReactNode {
  return dateTimePicker.Content();
});
