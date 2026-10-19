import * as Effect from 'effect/Effect';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { mutableStateOf, type MutableState, type State } from '@ivy/compose/runtime';
import { ViewModel, viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { MainTab } from '@ivy/legacy/data/model/MainTab';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { asLiveData, ioThread } from '@ivy/legacy/utils/MVVMExt';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';

// @HiltViewModel
export class MainViewModel extends ViewModel {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone, `start` drops
  // its `screen: MainScreen` parameter, and the back handler Kotlin registers in `nav.onBackPressed[screen]` is exposed
  // as `onBackPressed()` (the screen wires it with `useBackHandler`).
  static readonly make = viewModelFactory(
    () => [IvyWalletCtx, SyncExchangeRatesUseCase, AccountCreator, SharedPrefs, CurrencyRepository] as const,
    (ivyContext, syncExchangeRatesUseCase, accountCreator, sharedPrefs, currencyRepository) =>
      new MainViewModel(ivyContext, syncExchangeRatesUseCase, accountCreator, sharedPrefs, currencyRepository),
  );

  static readonly deps = viewModelDeps(() => [
    IvyWalletCtx,
    SyncExchangeRatesUseCase,
    AccountCreator,
    SharedPrefs,
    CurrencyRepository,
  ]);

  constructor(
    private readonly ivyContext: IvyWalletCtx,
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
    private readonly accountCreator: AccountCreator,
    private readonly sharedPrefs: SharedPrefs,
    private readonly currencyRepository: CurrencyRepository,
  ) {
    super();
  }

  /**
   * NOTE(port): `MutableLiveData<String>()` -> an observable `MutableState<string | null>` (no value = `null`);
   * the UI's `viewModel.currency.observeAsState("")` -> `viewModel.currency.value ?? ''` inside a composable.
   */
  private readonly _currency: MutableState<string | null> = mutableStateOf<string | null>(null);
  readonly currency: State<string | null> = asLiveData(this._currency);

  private backHandler: (() => boolean) | null = null;

  /** Kotlin `nav.onBackPressed[screen]` (set by `start`): `true` = handled; `false` when none is set. */
  onBackPressed(): boolean {
    return this.backHandler?.() ?? false;
  }

  start(): void {
    this.backHandler = () => {
      if (this.ivyContext.mainTab === MainTab.ACCOUNTS) {
        this.ivyContext.selectMainTab(MainTab.HOME);
        return true;
      } else {
        // Exiting (the backstack will close the app)
        return false;
      }
    };

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        const baseCurrency = yield* this.currencyRepository.getBaseCurrency();
        this._currency.value = baseCurrency.code;

        this.ivyContext.dataBackupCompleted = this.sharedPrefs.getBoolean(SharedPrefs.DATA_BACKUP_COMPLETED, false);

        yield* ioThread(() =>
          // Sync exchange rates
          this.syncExchangeRatesUseCase.sync(baseCurrency),
        );

        TestIdlingResource.decrement();
      }),
    );
  }

  selectTab(tab: MainTab): void {
    this.ivyContext.selectMainTab(tab);
  }

  createAccount(data: CreateAccountData): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* this.accountCreator.createAccount(data, () => Effect.void);

        TestIdlingResource.decrement();
      }),
    );
  }
}
