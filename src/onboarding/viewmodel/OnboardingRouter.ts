import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { router } from 'expo-router';
import type { MutableState } from '@ivy/compose/runtime';
import type { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import type { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import type { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import type { Category } from '@ivy/data/model/Category';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import type { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import type { OpResult } from '@ivy/legacy/utils/OpResult';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { Routes } from '@ivy/navigation/Screens';
import { OnboardingState } from '../OnboardingState';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import type { PreloadDataLogic } from '@ivy/wallet/domain/deprecated/logic/PreloadDataLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { TransactionReminderLogic } from '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderLogic';
import { toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import type { CoroutineScope } from '@ivy/kotlin/coroutines';

// NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` constructor parameter is gone
// (navigation goes through `router`), and the back handler that Kotlin registers in `nav.onBackPressed[screen]` is kept
// here and exposed as `onBackPressed()` (the screen wires it with `useBackHandler`).
export class OnboardingRouter {
  constructor(
    private readonly opGoogleSignIn: MutableState<OpResult<void> | null>,
    private readonly state: MutableState<OnboardingState>,
    private readonly accounts: MutableState<ImmutableList<AccountBalance>>,
    private readonly accountSuggestions: MutableState<ImmutableList<CreateAccountData>>,
    private readonly categories: MutableState<ImmutableList<Category>>,
    private readonly categorySuggestions: MutableState<ImmutableList<CreateCategoryData>>,

    private readonly accountDao: AccountDao,
    private readonly sharedPrefs: SharedPrefs,
    private readonly transactionReminderLogic: TransactionReminderLogic,
    private readonly preloadDataLogic: PreloadDataLogic,
    private readonly categoryRepository: CategoryRepository,
    private readonly logoutLogic: LogoutLogic,
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
  ) {}

  isLoginCache = false;

  private backHandler: (() => boolean) | null = null;

  /** Kotlin `nav.onBackPressed[screen]` of the onboarding screen: `true` = handled; `false` when none is set. */
  onBackPressed(): boolean {
    return this.backHandler?.() ?? false;
  }

  initBackHandling(viewModelScope: CoroutineScope, restartOnboarding: () => void): void {
    this.backHandler = () => {
      switch (this.state.value) {
        case OnboardingState.SPLASH: {
          // do nothing, consume back
          return true;
        }

        case OnboardingState.LOGIN: {
          // let the user exit the app
          return false;
        }

        case OnboardingState.CHOOSE_PATH: {
          this.state.value = OnboardingState.LOGIN;
          return true;
        }

        case OnboardingState.CURRENCY: {
          if (this.isLoginCache) {
            // user with Ivy account
            viewModelScope.launch(
              Effect.gen({ self: this }, function* () {
                yield* this.logoutLogic.logout();
                this.isLoginCache = false;
                restartOnboarding();
                this.state.value = OnboardingState.LOGIN;
              }),
            );
          } else {
            // fresh user
            this.state.value = OnboardingState.CHOOSE_PATH;
          }
          return true;
        }

        case OnboardingState.ACCOUNTS: {
          this.state.value = OnboardingState.CURRENCY;
          return true;
        }

        case OnboardingState.CATEGORIES: {
          this.state.value = OnboardingState.ACCOUNTS;
          return true;
        }

        // NOTE(port): Kotlin also handles `null -> { true }` ("do nothing, consume back"); the state is never null.
        default: {
          // do nothing, consume back
          return true;
        }
      }
    };
  }

  // ------------------------------------- Step 0 - Splash ----------------------------------------
  splashNext(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (this.state.value === OnboardingState.SPLASH) {
        yield* Effect.sleep('1000 millis');

        this.state.value = OnboardingState.LOGIN;
      }
    });
  }
  // ------------------------------------- Step 0 -------------------------------------------------

  // ------------------------------------- Step 1 - Login -----------------------------------------
  googleLoginNext(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (yield* this.isLogin()) {
        // Route logged user
        this.state.value = OnboardingState.CURRENCY;
      } else {
        // Route new user
        this.state.value = OnboardingState.CHOOSE_PATH;
      }
    });
  }

  private isLogin(): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      this.isLoginCache = yield* ioThread(() => Effect.map(this.accountDao.findAll(), (it) => it.length > 0));
      return this.isLoginCache;
    });
  }

  offlineAccountNext(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.state.value = OnboardingState.CHOOSE_PATH;
    });
  }
  // ------------------------------------- Step 1 -------------------------------------------------

  // ------------------------------------- Step 2 - Choose path -----------------------------------
  startImport(): void {
    router.push(
      Routes.import.href({
        launchedFromOnboarding: true,
      }),
    );
  }

  importSkip(): void {
    this.state.value = OnboardingState.CURRENCY;
  }

  importFinished(success: boolean): void {
    if (success) {
      this.state.value = OnboardingState.CURRENCY;
    }
  }

  startFresh(): void {
    this.state.value = OnboardingState.CURRENCY;
  }
  // ------------------------------------- Step 2 -------------------------------------------------

  // ------------------------------------- Step 3 - Currency --------------------------------------
  setBaseCurrencyNext(
    baseCurrency: IvyCurrency,
    accountsWithBalance: () => Effect.Effect<ImmutableList<AccountBalance>>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.routeToAccounts(baseCurrency, accountsWithBalance);

      if (yield* this.isLogin()) {
        yield* this.completeOnboarding(baseCurrency);
      }
    });
  }
  // ------------------------------------- Step 3 -------------------------------------------------

  // ------------------------------------- Step 4 - Accounts --------------------------------------
  accountsNext(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.routeToCategories();
    });
  }

  accountsSkip(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.routeToCategories();

      yield* ioThread(() => this.preloadDataLogic.preloadAccounts());
    });
  }
  // ------------------------------------- Step 4 -------------------------------------------------

  // ------------------------------------- Step 5 - Categories ------------------------------------
  categoriesNext(baseCurrency: IvyCurrency | null): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.completeOnboarding(baseCurrency);
    });
  }

  categoriesSkip(baseCurrency: IvyCurrency | null): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.completeOnboarding(baseCurrency);

      yield* ioThread(() => this.preloadDataLogic.preloadCategories());
    });
  }
  // ------------------------------------- Step 5 -------------------------------------------------

  // -------------------------------------- Routes ------------------------------------------------
  private routeToAccounts(
    baseCurrency: IvyCurrency,
    accountsWithBalance: () => Effect.Effect<ImmutableList<AccountBalance>>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const accounts = yield* accountsWithBalance();
      this.accounts.value = accounts;

      this.accountSuggestions.value = this.preloadDataLogic.accountSuggestions(baseCurrency.code);
      this.state.value = OnboardingState.ACCOUNTS;
    });
  }

  private routeToCategories(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.categories.value = yield* ioThread(() =>
        Effect.map(this.categoryRepository.findAll(), (it) => toImmutableList(it)),
      );
      this.categorySuggestions.value = this.preloadDataLogic.categorySuggestions();

      this.state.value = OnboardingState.CATEGORIES;
    });
  }

  private completeOnboarding(baseCurrency: IvyCurrency | null): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.sharedPrefs.putBoolean(SharedPrefs.ONBOARDING_COMPLETED, true);

      this.navigateOutOfOnboarding();

      // the rest below is not UI stuff so I don't care
      yield* ioThread(() =>
        Effect.gen({ self: this }, function* () {
          this.transactionReminderLogic.scheduleReminder();

          const assetCode = AssetCode.from(baseCurrency?.code ?? IvyCurrency.getDefault().code);
          if (Result.isSuccess(assetCode)) {
            yield* this.syncExchangeRatesUseCase.sync(assetCode.success);
          }
        }),
      );

      this.resetState();
    });
  }

  private resetState(): void {
    this.state.value = OnboardingState.SPLASH;
    this.opGoogleSignIn.value = null;
  }

  /** NOTE(port): Kotlin `resetBackStack(); navigateTo(MainScreen)` — the root layout's guard does it once the
   *  `onboarding_completed` flag is stored (`useAppGate`). */
  private navigateOutOfOnboarding(): void {}
  // -------------------------------------- Routes ------------------------------------------------
}
