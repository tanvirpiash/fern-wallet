import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import { Context } from '@ivy/android/content/Context';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { DataObserver, DataWriteEvent } from '@ivy/data/DataObserver';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { Features } from '@ivy/domain/features/Features';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import { doubleToString } from '@ivy/kotlin/Kotlin';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';
import { toCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { AccountsEvent } from './AccountsEvent';
import { AccountsState } from './AccountsState';

// @Stable
// @SuppressLint("StaticFieldLeak")
// @HiltViewModel
export class AccountsViewModel extends ComposeViewModel<AccountsState, AccountsEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        Context,
        IvyWalletCtx,
        SharedPrefs,
        CalcWalletBalanceAct,
        BaseCurrencyAct,
        AccountDataAct,
        AccountRepository,
        DataObserver,
        Features,
        TimeProvider,
        TimeConverter,
      ] as const,
    (
      context,
      ivyContext,
      sharedPrefs,
      calcWalletBalanceAct,
      baseCurrencyAct,
      accountDataAct,
      accountRepository,
      dataObserver,
      features,
      timeProvider,
      timeConverter,
    ) =>
      new AccountsViewModel(
        context,
        ivyContext,
        sharedPrefs,
        calcWalletBalanceAct,
        baseCurrencyAct,
        accountDataAct,
        accountRepository,
        dataObserver,
        features,
        timeProvider,
        timeConverter,
      ),
  );

  static readonly deps = viewModelDeps(() => [
    Context,
    IvyWalletCtx,
    SharedPrefs,
    CalcWalletBalanceAct,
    BaseCurrencyAct,
    AccountDataAct,
    AccountRepository,
    DataObserver,
    Features,
    TimeProvider,
    TimeConverter,
  ]);

  private readonly baseCurrency = mutableStateOf('');
  private readonly accountsData = mutableStateOf<readonly AccountData[]>([]);
  private readonly totalBalanceWithExcluded = mutableStateOf('');
  private readonly totalBalanceWithExcludedText = mutableStateOf('');
  private readonly totalBalanceWithoutExcluded = mutableStateOf('');
  private readonly totalBalanceWithoutExcludedText = mutableStateOf('');
  private readonly reorderVisible = mutableStateOf(false);

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
    private readonly ivyContext: IvyWalletCtx,
    private readonly sharedPrefs: SharedPrefs,
    private readonly calcWalletBalanceAct: CalcWalletBalanceAct,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly accountDataAct: AccountDataAct,
    private readonly accountRepository: AccountRepository,
    private readonly dataObserver: DataObserver,
    private readonly features: Features,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
    // init
    this.viewModelScope.launch(
      // `dataObserver.writeEvents.collectLatest { event -> … }`
      Stream.runDrain(
        Stream.switchMap(this.dataObserver.writeEvents, (event) =>
          Stream.fromEffect(
            Effect.sync(() => {
              if (DataWriteEvent.isAccountChange(event)) {
                this.onStart();
              } else {
                // do nothing
              }
            }),
          ),
        ),
      ),
    );
  }

  /** @Composable */
  override uiState(): AccountsState {
    LaunchedEffect([], () =>
      Effect.sync(() => {
        this.onStart();
      }),
    );

    return AccountsState({
      baseCurrency: this.getBaseCurrency(),
      accountsData: this.getAccountsData(),
      totalBalanceWithExcluded: this.getTotalBalanceWithExcluded(),
      totalBalanceWithExcludedText: this.getTotalBalanceWithExcludedText(),
      totalBalanceWithoutExcluded: this.getTotalBalanceWithoutExcluded(),
      totalBalanceWithoutExcludedText: this.getTotalBalanceWithoutExcludedText(),
      reorderVisible: this.getReorderVisible(),
      compactAccountsModeEnabled: this.getCompactAccountsMode(),
      hideTotalBalance: this.getHideTotalBalance(),
    });
  }

  /** @Composable */
  private getHideTotalBalance(): boolean {
    return this.features.hideTotalBalance.asEnabledState();
  }

  /** @Composable */
  private getBaseCurrency(): string {
    return this.baseCurrency.value;
  }

  /** @Composable */
  private getAccountsData(): ImmutableList<AccountData> {
    return toImmutableList(this.accountsData.value);
  }

  /** @Composable */
  private getTotalBalanceWithExcluded(): string {
    return this.totalBalanceWithExcluded.value;
  }

  /** @Composable */
  private getTotalBalanceWithExcludedText(): string {
    return this.totalBalanceWithExcludedText.value;
  }

  /** @Composable */
  private getTotalBalanceWithoutExcluded(): string {
    return this.totalBalanceWithoutExcluded.value;
  }

  /** @Composable */
  private getTotalBalanceWithoutExcludedText(): string {
    return this.totalBalanceWithoutExcludedText.value;
  }

  /** @Composable */
  private getReorderVisible(): boolean {
    return this.reorderVisible.value;
  }

  /** @Composable */
  private getCompactAccountsMode(): boolean {
    return this.features.compactAccountsMode.asEnabledState();
  }

  override onEvent(event: AccountsEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'OnReorder':
            yield* this.reorder(event.reorderedList);
            break;
          case 'OnReorderModalVisible':
            this.reorderModalVisible(event.reorderVisible);
            break;
        }
      }),
    );
  }

  private reorder(newOrder: readonly AccountData[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // ioThread { }
      yield* Effect.forEach(newOrder, (accountData, index) =>
        this.accountRepository.save({ ...accountData.account, orderNum: index }),
      );

      yield* this.startInternally();
    });
  }

  private onStart(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.startInternally();
      }),
    );
  }

  private startInternally(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const period = TimePeriod.currentMonth(
        /* startDayOfMonth = */ this.ivyContext.startDayOfMonth,
      ); // this must be monthly
      const range = toRange(period, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider);

      const baseCurrencyCode = yield* this.baseCurrencyAct.invoke();
      const accounts = toImmutableList(yield* this.accountRepository.findAll());

      const includeTransfersInCalc = this.sharedPrefs.getBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, false);

      const accountsDataList = yield* this.accountDataAct.invoke(
        AccountDataAct.Input({
          accounts: accounts,
          range: toCloseTimeRange(range),
          baseCurrency: baseCurrencyCode,
          includeTransfersInCalc: includeTransfersInCalc,
        }),
      );

      const totalBalanceWithExcludedAccounts = (yield* this.calcWalletBalanceAct.invoke(
        CalcWalletBalanceAct.Input({
          baseCurrency: baseCurrencyCode,
          withExcluded: true,
        }),
      )).toDouble();

      const totalBalanceWithoutExcludedAccounts = (yield* this.calcWalletBalanceAct.invoke(
        CalcWalletBalanceAct.Input({
          baseCurrency: baseCurrencyCode,
        }),
      )).toDouble();

      this.baseCurrency.value = baseCurrencyCode;
      this.accountsData.value = accountsDataList;
      this.totalBalanceWithExcluded.value = doubleToString(totalBalanceWithExcludedAccounts);
      this.totalBalanceWithExcludedText.value = this.context.getString(
        R.string.total,
        baseCurrencyCode,
        format(totalBalanceWithExcludedAccounts, baseCurrencyCode),
      );
      this.totalBalanceWithoutExcluded.value = doubleToString(totalBalanceWithoutExcludedAccounts);
      this.totalBalanceWithoutExcludedText.value = this.context.getString(
        R.string.total_exclusive,
        baseCurrencyCode,
        format(totalBalanceWithoutExcludedAccounts, baseCurrencyCode),
      );
    });
  }

  private reorderModalVisible(visible: boolean): void {
    this.reorderVisible.value = visible;
  }
}
