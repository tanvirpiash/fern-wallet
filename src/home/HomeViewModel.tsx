import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { Theme } from '@ivy/base/legacy/Theme';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, type MutableState, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import type { Category } from '@ivy/data/model/Category';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { Features } from '@ivy/domain/features/Features';
import { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import { fixUnit, then, thenInvokeAfter } from '@ivy/frp/Composition';
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import { type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import { Unit } from '@ivy/kotlin/Kotlin';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { AppBaseData } from '@ivy/legacy/data/AppBaseData';
import { BufferInfo } from '@ivy/legacy/data/BufferInfo';
import { LegacyDueSection } from '@ivy/legacy/data/DueSection';
import { toUTCCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { MainTab } from '@ivy/legacy/data/model/MainTab';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import { type TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Settings } from '@ivy/legacy/datamodel/Settings';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { UpdateSettingsAct } from '@ivy/legacy/domain/action/settings/UpdateSettingsAct';
import { ShouldHideIncomeAct } from '@ivy/legacy/domain/action/viewmodel/home/ShouldHideIncomeAct';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { Navigation } from '@ivy/navigation/Navigation';
import { BalanceScreen, MainScreen } from '@ivy/navigation/Screens';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { StartDayOfMonthAct } from '@ivy/wallet/domain/action/global/StartDayOfMonthAct';
import { CalcBufferDiffAct } from '@ivy/wallet/domain/action/settings/CalcBufferDiffAct';
import { SettingsAct } from '@ivy/wallet/domain/action/settings/SettingsAct';
import { HistoryWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/HistoryWithDateDivsAct';
import { HasTrnsAct } from '@ivy/wallet/domain/action/viewmodel/home/HasTrnsAct';
import { OverdueAct } from '@ivy/wallet/domain/action/viewmodel/home/OverdueAct';
import { ShouldHideBalanceAct } from '@ivy/wallet/domain/action/viewmodel/home/ShouldHideBalanceAct';
import { UpcomingAct } from '@ivy/wallet/domain/action/viewmodel/home/UpcomingAct';
import { UpdateAccCacheAct } from '@ivy/wallet/domain/action/viewmodel/home/UpdateAccCacheAct';
import { UpdateCategoriesCacheAct } from '@ivy/wallet/domain/action/viewmodel/home/UpdateCategoriesCacheAct';
import { CalcIncomeExpenseAct } from '@ivy/wallet/domain/action/wallet/CalcIncomeExpenseAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import type { ClosedTimeRange } from '@ivy/wallet/domain/pure/data/ClosedTimeRange';
import { IncomeExpensePair } from '@ivy/wallet/domain/pure/data/IncomeExpensePair';
import type { CustomerJourneyCardModel } from './customerjourney/CustomerJourneyCardModel';
import { CustomerJourneyCardsProvider } from './customerjourney/CustomerJourneyCardsProvider';
import type { HomeEvent } from './HomeEvent';
import { HomeState } from './HomeState';

const HOME_VIEW_MODEL_DEPS = () =>
  [
    IvyWalletCtx,
    Navigation,
    PlannedPaymentsLogic,
    CustomerJourneyCardsProvider,
    HistoryWithDateDivsAct,
    CalcIncomeExpenseAct,
    CalcWalletBalanceAct,
    SettingsAct,
    AccountsAct,
    CategoryRepository,
    CalcBufferDiffAct,
    UpcomingAct,
    OverdueAct,
    HasTrnsAct,
    StartDayOfMonthAct,
    ShouldHideBalanceAct,
    ShouldHideIncomeAct,
    UpdateSettingsAct,
    UpdateAccCacheAct,
    UpdateCategoriesCacheAct,
    SyncExchangeRatesUseCase,
    TransactionMapper,
    TimeProvider,
    TimeConverter,
    Features,
  ] as const;

// @Stable
// @HiltViewModel
export class HomeViewModel extends ComposeViewModel<HomeState, HomeEvent> {
  static readonly make = viewModelFactory(HOME_VIEW_MODEL_DEPS, (...deps) => new HomeViewModel(...deps));

  static readonly deps = viewModelDeps(HOME_VIEW_MODEL_DEPS);

  private readonly currentTheme = mutableStateOf(Theme.AUTO);
  private readonly name = mutableStateOf('');
  // NOTE(port): initialized in the constructor (TS initializes fields before constructor parameter properties).
  private readonly period: MutableState<TimePeriod>;
  private readonly baseData = mutableStateOf(
    AppBaseData({
      baseCurrency: '',
      accounts: persistentListOf(),
      categories: persistentListOf(),
    }),
  );
  private readonly history = mutableStateOf<ImmutableList<TransactionHistoryItem>>(persistentListOf());
  private readonly stats = mutableStateOf(IncomeExpensePair.zero());
  private readonly balance = mutableStateOf(BigDecimal.ZERO);
  private readonly buffer = mutableStateOf(
    BufferInfo({
      amount: BigDecimal.ZERO,
      bufferDiff: BigDecimal.ZERO,
    }),
  );
  private readonly upcoming = mutableStateOf(
    LegacyDueSection({
      trns: persistentListOf(),
      stats: IncomeExpensePair.zero(),
      expanded: false,
    }),
  );
  private readonly overdue = mutableStateOf(
    LegacyDueSection({
      trns: persistentListOf(),
      stats: IncomeExpensePair.zero(),
      expanded: false,
    }),
  );
  private readonly customerJourneyCards = mutableStateOf<ImmutableList<CustomerJourneyCardModel>>(persistentListOf());
  private readonly hideBalance = mutableStateOf(false);
  private readonly hideIncome = mutableStateOf(false);
  private readonly expanded = mutableStateOf(true);

  constructor(
    private readonly ivyContext: IvyWalletCtx,
    private readonly nav: Navigation,
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly customerJourneyLogic: CustomerJourneyCardsProvider,
    private readonly historyWithDateDivsAct: HistoryWithDateDivsAct,
    private readonly calcIncomeExpenseAct: CalcIncomeExpenseAct,
    private readonly calcWalletBalanceAct: CalcWalletBalanceAct,
    private readonly settingsAct: SettingsAct,
    private readonly accountsAct: AccountsAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly calcBufferDiffAct: CalcBufferDiffAct,
    private readonly upcomingAct: UpcomingAct,
    private readonly overdueAct: OverdueAct,
    private readonly hasTrnsAct: HasTrnsAct,
    private readonly startDayOfMonthAct: StartDayOfMonthAct,
    private readonly shouldHideBalanceAct: ShouldHideBalanceAct,
    private readonly shouldHideIncomeAct: ShouldHideIncomeAct,
    private readonly updateSettingsAct: UpdateSettingsAct,
    private readonly updateAccCacheAct: UpdateAccCacheAct,
    private readonly updateCategoriesCacheAct: UpdateCategoriesCacheAct,
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
    private readonly transactionMapper: TransactionMapper,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
    private readonly features: Features,
  ) {
    super();
    this.period = mutableStateOf(this.ivyContext.selectedPeriod);
  }

  /** @Composable */
  override uiState(): HomeState {
    LaunchedEffect([], () => this.start());

    return HomeState({
      theme: this.getTheme(),
      name: this.getName(),
      period: this.getPeriod(),
      baseData: this.getBaseData(),
      history: this.getHistory(),
      stats: this.getStats(),
      balance: this.getBalance(),
      buffer: this.getBuffer(),
      upcoming: this.getUpcoming(),
      overdue: this.getOverdue(),
      customerJourneyCards: this.getCustomerJourneyCards(),
      hideBalance: this.getHideBalance(),
      expanded: this.getExpanded(),
      hideIncome: this.getHideIncome(),
      shouldShowAccountSpecificColorInTransactions: this.getShouldShowAccountSpecificColorInTransactions(),
    });
  }

  /** @Composable */
  getShouldShowAccountSpecificColorInTransactions(): boolean {
    return this.features.showAccountColorsInTransactions.asEnabledState();
  }

  /** @Composable */
  private getTheme(): Theme {
    return this.currentTheme.value;
  }

  /** @Composable */
  private getName(): string {
    return this.name.value;
  }

  /** @Composable */
  private getPeriod(): TimePeriod {
    return this.period.value;
  }

  /** @Composable */
  private getBaseData(): AppBaseData {
    return this.baseData.value;
  }

  /** @Composable */
  private getHistory(): ImmutableList<TransactionHistoryItem> {
    return this.history.value;
  }

  /** @Composable */
  private getStats(): IncomeExpensePair {
    return this.stats.value;
  }

  /** @Composable */
  private getBalance(): BigDecimal {
    return this.balance.value;
  }

  /** @Composable */
  private getBuffer(): BufferInfo {
    return this.buffer.value;
  }

  /** @Composable */
  private getUpcoming(): LegacyDueSection {
    return this.upcoming.value;
  }

  /** @Composable */
  private getOverdue(): LegacyDueSection {
    return this.overdue.value;
  }

  /** @Composable */
  private getCustomerJourneyCards(): ImmutableList<CustomerJourneyCardModel> {
    return this.customerJourneyCards.value;
  }

  /** @Composable */
  private getHideBalance(): boolean {
    return this.hideBalance.value;
  }

  /** @Composable */
  private getExpanded(): boolean {
    return this.expanded.value;
  }

  /** @Composable */
  private getHideIncome(): boolean {
    return this.hideIncome.value;
  }

  override onEvent(event: HomeEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'BalanceClick':
            yield* this.onBalanceClick();
            break;
          case 'HiddenBalanceClick':
            yield* this.onHiddenBalanceClick();
            break;
          case 'HiddenIncomeClick':
            yield* this.onHiddenIncomeClick();
            break;
          case 'PayOrGetPlanned':
            yield* this.payOrGetPlanned(event.transaction);
            break;
          case 'SkipPlanned':
            yield* this.skipPlanned(event.transaction);
            break;
          case 'SkipAllPlanned':
            yield* this.skipAllPlanned(event.transactions);
            break;
          case 'SetPeriod':
            yield* this.setPeriod(event.period);
            break;
          case 'SelectNextMonth':
            yield* this.onSelectNextMonth();
            break;
          case 'SelectPreviousMonth':
            yield* this.onSelectPreviousMonth();
            break;
          case 'SetUpcomingExpanded':
            this.setUpcomingExpanded(event.expanded);
            break;
          case 'SetOverdueExpanded':
            this.setOverdueExpanded(event.expanded);
            break;
          case 'SetBuffer':
            this.setBuffer(event.buffer);
            break;
          case 'SetCurrency':
            // NOTE(port): Kotlin bug kept — `setCurrency(…).fixUnit()` only builds the composed lambda and never
            // invokes it, so this event changes nothing.
            fixUnit(this.setCurrency(event.currency));
            break;
          case 'SwitchTheme':
            this.switchTheme();
            break;
          case 'DismissCustomerJourneyCard':
            yield* this.dismissCustomerJourneyCard(event.card);
            break;
          case 'SetExpanded':
            this.setExpanded(event.expanded);
            break;
        }
      }),
    );
  }

  private start(): Effect.Effect<void> {
    return thenInvokeAfter(
      () =>
        Effect.gen({ self: this }, function* () {
          const startDay = yield* this.startDayOfMonthAct.invoke(Unit);
          return this.ivyContext.initSelectedPeriodInMemory(/* startDayOfMonth = */ startDay);
        }),
      (timePeriod: TimePeriod) => this.reload(timePeriod),
    );
  }

  // -----------------------------------------------------------------------------------
  private reload(timePeriod: TimePeriod = this.ivyContext.selectedPeriod): Effect.Effect<void> {
    // NOTE(port): `suspend {…} then ::a then ::b … thenInvokeAfter ::f`; the chain is hoisted into a const
    // only because TS can't infer long nested generic FRP calls.
    const chain = then(
      () =>
        Effect.gen({ self: this }, function* () {
          const settings = yield* this.settingsAct.invoke(Unit);
          const hideBalance = yield* this.shouldHideBalanceAct.invoke(Unit);
          const hideIncome = yield* this.shouldHideIncomeAct.invoke(Unit);

          this.currentTheme.value = settings.theme;
          this.name.value = settings.name;
          this.period.value = timePeriod;
          this.hideBalance.value = hideBalance;
          this.hideIncome.value = hideIncome;

          // This method is used to restore the theme when user imports locally backed up data
          this.ivyContext.switchTheme(/* theme = */ settings.theme);

          return [
            settings,
            toUTCCloseTimeRange(
              toRange(
                this.period.value,
                /* startDateOfMonth = */ this.ivyContext.startDayOfMonth,
                /* timeConverter = */ this.timeConverter,
                /* timeProvider = */ this.timeProvider,
              ),
            ),
          ] as const;
        }),
      (input: readonly [Settings, ClosedTimeRange]) => this.loadAppBaseData(input),
      (input: readonly [Settings, ClosedTimeRange, readonly Account[]]) => this.loadIncomeExpenseBalance(input),
      (input: readonly [Settings, ClosedTimeRange, BigDecimal]) => this.loadBuffer(input),
      (input: readonly [string, ClosedTimeRange]) => this.loadTrnHistory(input),
      (input: readonly [string, ClosedTimeRange]) => this.loadDueTrns(input),
    );
    return thenInvokeAfter(chain, (unit: void) => this.loadCustomerJourney(unit));
  }

  private loadAppBaseData(
    input: readonly [Settings, ClosedTimeRange],
  ): Effect.Effect<readonly [Settings, ClosedTimeRange, readonly Account[]]> {
    const chain = then(
      () => Effect.void,
      this.accountsAct,
      this.updateAccCacheAct,
      (accounts: readonly Account[]) => accounts,
      (accounts: readonly Account[]) =>
        Effect.gen({ self: this }, function* () {
          const retrievedCategories = yield* this.categoryRepository.findAll();
          const categories = yield* this.updateCategoriesCacheAct.invoke(retrievedCategories);
          return [accounts, categories] as const;
        }),
    );
    return thenInvokeAfter(chain, ([accounts, categories]: readonly [readonly Account[], readonly Category[]]) => {
      const [settings, timeRange] = input;

      this.baseData.value = AppBaseData({
        baseCurrency: settings.baseCurrency,
        categories: toImmutableList(categories),
        accounts: toImmutableList(accounts),
      });

      return [settings, timeRange, accounts] as const;
    });
  }

  private loadIncomeExpenseBalance(
    input: readonly [Settings, ClosedTimeRange, readonly Account[]],
  ): Effect.Effect<readonly [Settings, ClosedTimeRange, BigDecimal]> {
    return Effect.gen({ self: this }, function* () {
      const [settings, timeRange, accounts] = input;

      const incomeExpense = yield* this.calcIncomeExpenseAct.invoke(
        CalcIncomeExpenseAct.Input({
          baseCurrency: settings.baseCurrency,
          accounts: accounts,
          range: timeRange,
        }),
      );

      const balanceAmount = yield* this.calcWalletBalanceAct.invoke(
        CalcWalletBalanceAct.Input({ baseCurrency: settings.baseCurrency }),
      );

      this.balance.value = balanceAmount;
      this.stats.value = incomeExpense;

      return [settings, timeRange, balanceAmount] as const;
    });
  }

  private loadBuffer(
    input: readonly [Settings, ClosedTimeRange, BigDecimal],
  ): Effect.Effect<readonly [string, ClosedTimeRange]> {
    return Effect.gen({ self: this }, function* () {
      const [settings, timeRange, balance] = input;

      this.buffer.value = BufferInfo({
        amount: settings.bufferAmount,
        bufferDiff: yield* this.calcBufferDiffAct.invoke(
          CalcBufferDiffAct.Input({
            balance: balance,
            buffer: settings.bufferAmount,
          }),
        ),
      });

      return [settings.baseCurrency, timeRange] as const;
    });
  }

  private loadTrnHistory(input: readonly [string, ClosedTimeRange]): Effect.Effect<readonly [string, ClosedTimeRange]> {
    return Effect.gen({ self: this }, function* () {
      const [baseCurrency, timeRange] = input;

      this.history.value = yield* this.historyWithDateDivsAct.invoke(
        HistoryWithDateDivsAct.Input({
          range: timeRange,
          baseCurrency: baseCurrency,
        }),
      );

      return [baseCurrency, timeRange] as const;
    });
  }

  private loadDueTrns(input: readonly [string, ClosedTimeRange]): Effect.Effect<void> {
    const chain = then(
      () => UpcomingAct.Input({ baseCurrency: input[0], range: input[1] }),
      this.upcomingAct,
      (result: UpcomingAct.Output) => {
        this.upcoming.value = LegacyDueSection({
          // with(transactionMapper) { it.toEntity().toLegacyDomain() }
          trns: toImmutableList(result.upcomingTrns.map((it) => toLegacyDomain(this.transactionMapper.toEntity(it)))),
          stats: result.upcoming,
          expanded: this.upcoming.value.expanded,
        });
      },
      () => OverdueAct.Input({ baseCurrency: input[0], toRange: input[1].to }),
      this.overdueAct,
    );
    return thenInvokeAfter(chain, (result: OverdueAct.Output) => {
      this.overdue.value = LegacyDueSection({
        trns: toImmutableList(result.overdueTrns.map((it) => toLegacyDomain(this.transactionMapper.toEntity(it)))),
        stats: result.overdue,
        expanded: this.overdue.value.expanded,
      });
    });
  }

  private loadCustomerJourney(_unit: void): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.customerJourneyCards.value = yield* ioThread(() =>
        Effect.map(this.customerJourneyLogic.loadCards(), (it) => toImmutableList(it)),
      );
    });
  }
  // -----------------------------------------------------------------

  private setUpcomingExpanded(expanded: boolean): void {
    this.upcoming.value = { ...this.upcoming.value, expanded: expanded };
  }

  private setOverdueExpanded(expanded: boolean): void {
    this.overdue.value = { ...this.overdue.value, expanded: expanded };
  }

  private onBalanceClick(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const hasTransactions = yield* this.hasTrnsAct.invoke(Unit);
      if (hasTransactions) {
        // has transactions show him "Balance" screen
        this.nav.navigateTo(BalanceScreen);
      } else {
        // doesn't have transactions lead him to adjust balance
        this.ivyContext.selectMainTab(MainTab.ACCOUNTS);
        this.nav.navigateTo(MainScreen);
      }
    });
  }

  private onHiddenBalanceClick(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.hideBalance.value = false;

      // Showing Balance fow 5s
      yield* Effect.sleep('5000 millis');

      this.hideBalance.value = true;
    });
  }

  private onHiddenIncomeClick(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.hideIncome.value = false;

      // Showing Balance fow 5s
      yield* Effect.sleep('5000 millis');

      this.hideIncome.value = true;
    });
  }

  private switchTheme(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const settings = yield* this.settingsAct.getSettingsWithNextTheme();
        yield* this.updateSettingsAct.invoke(settings);
        this.ivyContext.switchTheme(settings.theme);
        this.currentTheme.value = settings.theme;
      }),
    );
  }

  private setBuffer(newBuffer: number): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const currentSettings: Settings = {
          ...(yield* this.settingsAct.getSettings()),
          bufferAmount: toBigDecimal(newBuffer),
        };
        yield* this.updateSettingsAct.invoke(currentSettings);
        this.buffer.value = { ...this.buffer.value, amount: currentSettings.bufferAmount };
      }),
    );
  }

  /**
   * NOTE(port): Kotlin `private suspend fun setCurrency(newCurrency: String) = settingsAct then {…} …`; it only
   * builds the composition (nothing suspends), so it returns the composed function directly.
   */
  private setCurrency(newCurrency: string): (unit: void) => Effect.Effect<void> {
    return then(
      this.settingsAct,
      (it: Settings) => ({ ...it, baseCurrency: newCurrency }),
      this.updateSettingsAct,
      () =>
        Effect.gen({ self: this }, function* () {
          // update exchange rates from POV of the new base currency
          const assetCode = AssetCode.from(newCurrency);
          if (Result.isSuccess(assetCode)) {
            yield* this.syncExchangeRatesUseCase.sync(assetCode.success);
          }
          return assetCode;
        }),
      () => this.reload(),
    );
  }

  private payOrGetPlanned(transaction: Transaction): Effect.Effect<void> {
    return this.plannedPaymentsLogic.payOrGetLegacy(
      transaction,
      undefined,
      /* skipTransaction = */ false,
      () => this.reload(),
    );
  }

  private skipPlanned(transaction: Transaction): Effect.Effect<void> {
    return this.plannedPaymentsLogic.payOrGetLegacy(
      transaction,
      undefined,
      /* skipTransaction = */ true,
      () => this.reload(),
    );
  }

  private skipAllPlanned(transactions: readonly Transaction[]): Effect.Effect<void> {
    return this.plannedPaymentsLogic.payOrGetLegacy(
      transactions,
      undefined,
      /* skipTransaction = */ true,
      () => this.reload(),
    );
  }

  private dismissCustomerJourneyCard(card: CustomerJourneyCardModel): Effect.Effect<void> {
    return thenInvokeAfter(
      () =>
        Effect.sync(() => {
          this.customerJourneyLogic.dismissCard(card);
        }),
      () => this.reload(),
    );
  }

  private onSelectNextMonth(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const month = this.period.value.month;
      const year = this.period.value.year ?? dateNowUTC().year();
      const period = month != null ? incrementMonthPeriod(month, this.ivyContext, 1, /* year = */ year) : null;
      if (period != null) {
        yield* this.setPeriod(period);
      }
    });
  }

  private onSelectPreviousMonth(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const month = this.period.value.month;
      const year = this.period.value.year ?? dateNowUTC().year();
      const period = month != null ? incrementMonthPeriod(month, this.ivyContext, -1, /* year = */ year) : null;
      if (period != null) {
        yield* this.setPeriod(period);
      }
    });
  }

  private setPeriod(period: TimePeriod): Effect.Effect<void> {
    return this.reload(period);
  }

  // @JvmName("setExpandedMethod")
  private setExpanded(expanded: boolean): void {
    this.expanded.value = expanded;
  }
}
