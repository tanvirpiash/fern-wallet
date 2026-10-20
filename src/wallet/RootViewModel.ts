import * as Effect from 'effect/Effect';
import { router } from 'expo-router';
import type { LocalAuthenticationResult } from 'expo-local-authentication';
import type { Intent } from '@ivy/android/content/Intent';
import { Timber } from '@ivy/android/util/Log';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { Theme } from '@ivy/base/legacy/Theme';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { mutableStateOf, type State } from '@ivy/compose/runtime';
import { ViewModel, viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { LegalRepository } from '@ivy/data/repository/LegalRepository';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import type { Job } from '@ivy/kotlin/coroutines';
import { IllegalArgumentException } from '@ivy/kotlin/Kotlin';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { Routes } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { TransactionReminderLogic } from '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderLogic';
import { MigrationsManager } from './migrations/MigrationsManager';

/**
 * NOTE(port): `androidx.biometric.BiometricPrompt.AuthenticationCallback` stand-in. RootActivity runs
 * expo-local-authentication's `authenticateAsync()` and maps its single result onto these callbacks
 * (success -> `onAuthenticationSucceeded`, `'authentication_failed'` -> `onAuthenticationFailed`, any other error ->
 * `onAuthenticationError`). Unlike BiometricPrompt, `onAuthenticationFailed` fires once at the end, not per attempt.
 */
export interface AuthenticationCallback {
  onAuthenticationSucceeded(result: LocalAuthenticationResult): void;
  onAuthenticationFailed(): void;
  onAuthenticationError(errorCode: number, errString: string): void;
}

// @HiltViewModel
export class RootViewModel extends ViewModel {
  static readonly make = viewModelFactory(
    () =>
      [IvyWalletCtx, SettingsDao, SharedPrefs, TransactionReminderLogic, MigrationsManager, LegalRepository] as const,
    (ivyContext, settingsDao, sharedPrefs, transactionReminderLogic, migrationsManager, legalRepo) =>
      new RootViewModel(ivyContext, settingsDao, sharedPrefs, transactionReminderLogic, migrationsManager, legalRepo),
  );

  static readonly deps = viewModelDeps(() => [
    IvyWalletCtx,
    SettingsDao,
    SharedPrefs,
    TransactionReminderLogic,
    MigrationsManager,
    LegalRepository,
  ]);

  static readonly EXTRA_ADD_TRANSACTION_TYPE = 'add_transaction_type_extra';

  static readonly USER_INACTIVITY_TIME_LIMIT = 60; // Time in seconds

  constructor(
    private readonly ivyContext: IvyWalletCtx,
    private readonly settingsDao: SettingsDao,
    private readonly sharedPrefs: SharedPrefs,
    private readonly transactionReminderLogic: TransactionReminderLogic,
    private readonly migrationsManager: MigrationsManager,
    private readonly legalRepo: LegalRepository,
  ) {
    super();
  }

  private appLockEnabled = false;

  /**
   * NOTE(port): Expo Router (user decision). Kotlin `navigateTo` on start pushed the first screen; here the first start
   * replaces the blank start route, later starts (a deep link while running, a theme change re-running `start`) don't
   * stack another Main / Onboarding / Disclaimer — only a special start (add transaction) is pushed.
   */
  private startedOnce = false;

  private showStartScreen(href: (typeof Routes)['main'] | (typeof Routes)['onboarding']): void {
    if (!this.startedOnce) router.replace(href);
  }

  /**
   * NOTE(port): `MutableStateFlow<Boolean?>(null)` -> Compose `mutableStateOf` so the root composable observes it
   * directly (`viewModel.appLocked.value`, MobX) instead of `collectAsState()`.
   */
  private readonly _appLocked = mutableStateOf<boolean | null>(null);
  readonly appLocked: State<boolean | null> = this._appLocked;

  start(systemDarkMode: boolean, intent: Intent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const theme = (yield* this.settingsDao.findAll())[0]?.theme ?? (systemDarkMode ? Theme.DARK : Theme.LIGHT);
            this.ivyContext.switchTheme(theme);

            this.ivyContext.initStartDayOfMonthInMemory(this.sharedPrefs);
          }),
        );

        TestIdlingResource.decrement();
      }),
    );

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            this.appLockEnabled = this.sharedPrefs.getBoolean(SharedPrefs.APP_LOCK_ENABLED, false);
            // initial app locked state
            this._appLocked.value = this.appLockEnabled;

            // NOTE(port): the disclaimer flag is read before navigating (Kotlin reads it after), so the start screen
            // and the Disclaimer over it are pushed in one tick: the start screen is never shown (or started) before
            // the Disclaimer covers it, like Kotlin, where only the top screen is composed.
            const showDisclaimer = !this.startedOnce && !(yield* this.legalRepo.isDisclaimerAccepted());
            if (this.isOnboardingCompleted()) {
              this.navigateOnboardedUser(intent);
            } else {
              this.showStartScreen(Routes.onboarding);
            }
            if (showDisclaimer) {
              router.push(Routes.disclaimer);
            }
            this.startedOnce = true;
          }),
        );

        TestIdlingResource.decrement();
      }),
    );

    this.viewModelScope.launch(this.migrationsManager.executeMigrations());
  }

  private navigateOnboardedUser(intent: Intent): void {
    if (!this.handleSpecialStart(intent)) {
      this.showStartScreen(Routes.main);
      this.transactionReminderLogic.scheduleReminder();
    }
  }

  // @Suppress("SwallowedException")
  private handleSpecialStart(intent: Intent): boolean {
    let addTrnType: TransactionType | null;
    try {
      addTrnType =
        asTransactionType(intent.getSerializableExtra(RootViewModel.EXTRA_ADD_TRANSACTION_TYPE)) ??
        transactionTypeValueOf(intent.getStringExtra(RootViewModel.EXTRA_ADD_TRANSACTION_TYPE) ?? '');
    } catch (e) {
      if (!(e instanceof IllegalArgumentException)) throw e;
      addTrnType = null;
    }

    if (addTrnType != null) {
      // NOTE(port): Kotlin pushed EditTransaction as the first screen (closing it falls back to Main, see
      // EditTransactionViewModel.closeScreen); on the first start it replaces the blank start route.
      const href = Routes.editTransaction.href({ initialTransactionId: null, type: addTrnType });
      if (this.startedOnce) router.push(href);
      else router.replace(href);

      return true;
    }

    return false;
  }

  // @Suppress("EmptyFunctionBlock")
  handleBiometricAuthResult(onAuthSuccess: () => void = () => {}): AuthenticationCallback {
    return {
      onAuthenticationSucceeded: (_result: LocalAuthenticationResult) => {
        Timber.d(stringRes(R.string.authentication_succeeded));
        this.unlockApp();
        onAuthSuccess();
      },

      onAuthenticationFailed: () => {
        Timber.d(stringRes(R.string.authentication_failed));
      },

      onAuthenticationError: (_errorCode: number, _errString: string) => {},
    };
  }

  private isOnboardingCompleted(): boolean {
    return this.sharedPrefs.getBoolean(SharedPrefs.ONBOARDING_COMPLETED, false);
  }

  // App Lock & UserInactivity --------------------------------------------------------------------
  isAppLockEnabled(): boolean {
    return this.appLockEnabled;
  }

  isAppLocked(): boolean {
    // by default we assume that the app is locked
    return this.appLocked.value ?? true;
  }

  lockApp(): void {
    this._appLocked.value = true;
  }

  unlockApp(): void {
    this._appLocked.value = false;
  }

  /** NOTE(port): `AtomicLong` -> a plain number (JS is single-threaded). */
  private userInactiveTime = 0;
  private userInactiveJob: Job | null = null;

  // @Suppress("MagicNumber")
  startUserInactiveTimeCounter(): void {
    if (this.userInactiveJob != null && this.userInactiveJob.isActive) return;

    this.userInactiveJob = this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        // NOTE(port): `!userInactiveJob.isCancelled` -> `isActive` (our Job has no `isCancelled`; the job only ends by
        // cancelling itself, so both are equivalent while it runs). The job isn't assigned yet on the first
        // iteration in JS (launch() returns after the fiber starts), so a null job counts as "running".
        while (
          this.userInactiveTime < RootViewModel.USER_INACTIVITY_TIME_LIMIT &&
          (this.userInactiveJob == null || this.userInactiveJob.isActive)
        ) {
          yield* Effect.sleep('1000 millis');
          this.userInactiveTime++;
        }

        if (!this.isAppLocked()) {
          this.lockApp();
        }

        // cancel() — NOTE(port): the job just ends here.
      }),
    );
  }

  checkUserInactiveTimeStatus(): void {
    if (this.userInactiveTime < RootViewModel.USER_INACTIVITY_TIME_LIMIT) {
      // NOTE(port): `isCancelled == false` -> `isActive` (see startUserInactiveTimeCounter)
      if (this.userInactiveJob != null && this.userInactiveJob.isActive) {
        this.userInactiveJob.cancel();
        this.resetUserInactiveTimer();
      }
    }
  }

  resetUserInactiveTimer(): void {
    this.userInactiveTime = 0;
  }
}

/** NOTE(port): `intent.getSerializableExtra(…) as? TransactionType` — extras are strings in the Expo app. */
function asTransactionType(value: string | null): TransactionType | null {
  return value != null && (Object.values(TransactionType) as string[]).includes(value)
    ? (value as TransactionType)
    : null;
}

/** `TransactionType.valueOf(s)` — throws `IllegalArgumentException` for unknown names, like Kotlin. */
function transactionTypeValueOf(name: string): TransactionType {
  const value = TransactionType[name as keyof typeof TransactionType] as TransactionType | undefined;
  if (value === undefined) {
    throw new IllegalArgumentException(`No enum constant com.ivy.base.model.TransactionType.${name}`);
  }
  return value;
}
