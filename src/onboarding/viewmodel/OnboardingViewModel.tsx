import * as Effect from 'effect/Effect';
import { mutableStateOf, type State } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { Theme } from '@ivy/base/legacy/Theme';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { WriteSettingsDao } from '@ivy/data/db/dao/write/WriteSettingsDao';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import type { Category } from '@ivy/data/model/Category';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { Settings, toEntity } from '@ivy/legacy/datamodel/Settings';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import type { OpResult } from '@ivy/legacy/utils/OpResult';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { OnboardingDetailState } from '../OnboardingDetailState';
import type { OnboardingEvent } from '../OnboardingEvent';
import { OnboardingState } from '../OnboardingState';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PreloadDataLogic } from '@ivy/wallet/domain/deprecated/logic/PreloadDataLogic';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { TransactionReminderLogic } from '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderLogic';
import { toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { toBigDecimal } from '@ivy/java/math';
import { OnboardingRouter } from './OnboardingRouter';

// @Stable
// @HiltViewModel
export class OnboardingViewModel extends ComposeViewModel<OnboardingDetailState, OnboardingEvent> {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone, `start` drops
  // its `screen: OnboardingScreen` parameter, and the back handling is exposed as `onBackPressed()`.
  static readonly make = viewModelFactory(
    () =>
      [
        AccountDao,
        SettingsDao,
        WalletAccountLogic,
        CategoryCreator,
        CategoryRepository,
        AccountCreator,
        AccountsAct,
        SyncExchangeRatesUseCase,
        WriteSettingsDao,
        SharedPrefs,
        TransactionReminderLogic,
        PreloadDataLogic,
        LogoutLogic,
      ] as const,
    (
      accountDao,
      settingsDao,
      accountLogic,
      categoryCreator,
      categoryRepository,
      accountCreator,
      accountsAct,
      syncExchangeRatesUseCase,
      settingsWriter,
      sharedPrefs,
      transactionReminderLogic,
      preloadDataLogic,
      logoutLogic,
    ) =>
      new OnboardingViewModel(
        accountDao,
        settingsDao,
        accountLogic,
        categoryCreator,
        categoryRepository,
        accountCreator,
        accountsAct,
        syncExchangeRatesUseCase,
        settingsWriter,
        sharedPrefs,
        transactionReminderLogic,
        preloadDataLogic,
        logoutLogic,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    AccountDao,
    SettingsDao,
    WalletAccountLogic,
    CategoryCreator,
    CategoryRepository,
    AccountCreator,
    AccountsAct,
    SyncExchangeRatesUseCase,
    WriteSettingsDao,
    SharedPrefs,
    TransactionReminderLogic,
    PreloadDataLogic,
    LogoutLogic,
  ]);

  constructor(
    private readonly accountDao: AccountDao,
    private readonly settingsDao: SettingsDao,
    private readonly accountLogic: WalletAccountLogic,
    private readonly categoryCreator: CategoryCreator,
    private readonly categoryRepository: CategoryRepository,
    private readonly accountCreator: AccountCreator,

    private readonly accountsAct: AccountsAct,
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
    private readonly settingsWriter: WriteSettingsDao,

    // Only OnboardingRouter stuff
    sharedPrefs: SharedPrefs,
    transactionReminderLogic: TransactionReminderLogic,
    preloadDataLogic: PreloadDataLogic,
    logoutLogic: LogoutLogic,
  ) {
    super();
    // NOTE(port): `private val router = OnboardingRouter(…)` is initialized here because it needs the plain
    // (non-property) constructor parameters; TS field initializers can't see them.
    this.router = new OnboardingRouter(
      /* opGoogleSignIn = */ this._opGoogleSignIn,
      /* state = */ this._state,
      /* accounts = */ this._accounts,
      /* accountSuggestions = */ this._accountSuggestions,
      /* categories = */ this._categories,
      /* categorySuggestions = */ this._categorySuggestions,

      /* accountDao = */ this.accountDao,
      /* sharedPrefs = */ sharedPrefs,
      /* transactionReminderLogic = */ transactionReminderLogic,
      /* preloadDataLogic = */ preloadDataLogic,
      /* categoryRepository = */ this.categoryRepository,
      /* logoutLogic = */ logoutLogic,
      /* syncExchangeRatesUseCase = */ this.syncExchangeRatesUseCase,
    );
  }

  private readonly _state = mutableStateOf(OnboardingState.SPLASH);
  readonly state: State<OnboardingState> = this._state;

  private readonly _currency = mutableStateOf(IvyCurrency.getDefault());
  private readonly _opGoogleSignIn = mutableStateOf<OpResult<void> | null>(null);
  private readonly _accounts = mutableStateOf<ImmutableList<AccountBalance>>(toImmutableList<AccountBalance>([]));
  private readonly _accountSuggestions = mutableStateOf<ImmutableList<CreateAccountData>>(
    toImmutableList<CreateAccountData>([]),
  );
  private readonly _categories = mutableStateOf<ImmutableList<Category>>(toImmutableList<Category>([]));
  private readonly _categorySuggestions = mutableStateOf<ImmutableList<CreateCategoryData>>(
    toImmutableList<CreateCategoryData>([]),
  );

  // @Composable
  override uiState(): OnboardingDetailState {
    return OnboardingDetailState({
      currency: this._currency.value,
      accounts: this._accounts.value,
      accountSuggestions: this._accountSuggestions.value,
      categories: this._categories.value,
      categorySuggestions: this._categorySuggestions.value,
    });
  }

  private readonly router: OnboardingRouter;

  start(isSystemDarkMode: boolean): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.initiateSettings(isSystemDarkMode);

        this.router.initBackHandling(
          /* viewModelScope = */ this.viewModelScope,
          /* restartOnboarding = */ () => {
            this.start(isSystemDarkMode);
          },
        );

        yield* this.router.splashNext();
      }),
    );
  }

  /** Kotlin `nav.onBackPressed[screen]` (set by `OnboardingRouter.initBackHandling`): `true` = handled. */
  onBackPressed(): boolean {
    return this.router.onBackPressed();
  }

  private initiateSettings(isSystemDarkMode: boolean): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const defaultCurrency = IvyCurrency.getDefault();
      this._currency.value = defaultCurrency;

      yield* ioThread(() =>
        Effect.gen({ self: this }, function* () {
          if ((yield* this.settingsDao.findAll()).length === 0) {
            yield* this.settingsWriter.save(
              toEntity(
                Settings({
                  theme: isSystemDarkMode ? Theme.DARK : Theme.LIGHT,
                  name: '',
                  baseCurrency: defaultCurrency.code,
                  bufferAmount: toBigDecimal(1000.0),
                }),
              ),
            );
          }
        }),
      );
    });
  }

  override onEvent(event: OnboardingEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'CreateAccount':
            return yield* this.createAccount(event.data);
          case 'CreateCategory':
            return yield* this.createCategory(event.data);
          case 'EditAccount':
            return yield* this.editAccount(event.account, event.newBalance);
          case 'EditCategory':
            return yield* this.editCategory(event.updatedCategory);
          case 'ImportFinished':
            return this.importFinished(event.success);
          case 'ImportSkip':
            return this.importSkip();
          case 'LoginOfflineAccount':
            return yield* this.loginOfflineAccount();
          case 'OnAddAccountsDone':
            return yield* this.onAddAccountsDone();
          case 'OnAddAccountsSkip':
            return yield* this.onAddAccountsSkip();
          case 'OnAddCategoriesDone':
            return yield* this.onAddCategoriesDone();
          case 'OnAddCategoriesSkip':
            return yield* this.onAddCategoriesSkip();
          case 'SetBaseCurrency':
            return yield* this.setBaseCurrency(event.baseCurrency);
          case 'StartFresh':
            return this.startFresh();
          case 'StartImport':
            return this.startImport();
        }
      }),
    );
  }

  private loginOfflineAccount(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.router.offlineAccountNext();
    });
  }
  // Step 1 ---------------------------------------------------------------------------------------

  // Step 2 ---------------------------------------------------------------------------------------
  private startImport(): void {
    this.router.startImport();
  }

  importSkip(): void {
    this.router.importSkip();
  }

  importFinished(success: boolean): void {
    this.router.importFinished(success);
  }

  private startFresh(): void {
    this.router.startFresh();
  }
  // Step 2 ---------------------------------------------------------------------------------------

  private setBaseCurrency(baseCurrency: IvyCurrency): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.updateBaseCurrency(baseCurrency);
      yield* this.router.setBaseCurrencyNext(
        /* baseCurrency = */ baseCurrency,
        /* accountsWithBalance = */ () => this.accountsWithBalance(),
      );
    });
  }

  private updateBaseCurrency(baseCurrency: IvyCurrency): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* ioThread(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.settingsWriter.save({
            ...(yield* this.settingsDao.findFirst()),
            currency: baseCurrency.code,
          });
        }),
      );
      this._currency.value = baseCurrency;
    });
  }

  // --------------------- Accounts ---------------------------------------------------------------
  private editAccount(account: Account, newBalance: number): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.accountCreator.editAccount(account, newBalance, () =>
        Effect.gen({ self: this }, function* () {
          this._accounts.value = yield* this.accountsWithBalance();
        }),
      );
    });
  }

  private createAccount(data: CreateAccountData): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.accountCreator.createAccount(data, () =>
        Effect.gen({ self: this }, function* () {
          this._accounts.value = yield* this.accountsWithBalance();
        }),
      );
    });
  }

  private accountsWithBalance(): Effect.Effect<ImmutableList<AccountBalance>> {
    return ioThread(() =>
      Effect.gen({ self: this }, function* () {
        const accounts = yield* this.accountsAct.invoke(undefined);
        const result: AccountBalance[] = [];
        for (const it of accounts) {
          result.push(
            AccountBalance({
              account: it,
              balance: yield* ioThread(() => this.accountLogic.calculateAccountBalance(it)),
            }),
          );
        }
        return toImmutableList(result);
      }),
    );
  }

  private onAddAccountsDone(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.router.accountsNext();
    });
  }

  private onAddAccountsSkip(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.router.accountsSkip();
    });
  }
  // --------------------- Accounts ---------------------------------------------------------------

  // ---------------------------- Categories ------------------------------------------------------
  private editCategory(updatedCategory: Category): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.categoryCreator.editCategory(updatedCategory, () =>
        Effect.gen({ self: this }, function* () {
          this._categories.value = toImmutableList(yield* this.categoryRepository.findAll());
        }),
      );
    });
  }

  private createCategory(data: CreateCategoryData): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.categoryCreator.createCategory(data, () =>
        Effect.gen({ self: this }, function* () {
          this._categories.value = toImmutableList(yield* this.categoryRepository.findAll());
        }),
      );
    });
  }

  private onAddCategoriesDone(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.router.categoriesNext(/* baseCurrency = */ this._currency.value);
    });
  }

  private onAddCategoriesSkip(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.router.categoriesSkip(/* baseCurrency = */ this._currency.value);
    });
  }
  // ---------------------------- Categories ------------------------------------------------------
}
