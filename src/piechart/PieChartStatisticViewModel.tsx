import * as Effect from 'effect/Effect';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import type { Category } from '@ivy/data/model/Category';
import { kEquals } from '@ivy/kotlin/equals';
import { type ImmutableList, persistentListOf, sortedByDescending, toImmutableList } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import type { PieChartStatisticScreen } from '@ivy/navigation/Screens';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';
import { PieChartAct } from './action/PieChartAct';
import type { CategoryAmount } from './CategoryAmount';
import type { PieChartStatisticEvent } from './PieChartStatisticEvent';
import { PieChartStatisticState } from './PieChartStatisticState';
import { SelectedCategory } from './SelectedCategory';

// @Stable
// @HiltViewModel
export class PieChartStatisticViewModel extends ComposeViewModel<PieChartStatisticState, PieChartStatisticEvent> {
  static readonly make = viewModelFactory(
    () => [SettingsDao, IvyWalletCtx, PieChartAct, SharedPrefs, TimeProvider, TimeConverter] as const,
    (settingsDao, ivyContext, pieChartAct, sharedPrefs, timeProvider, timeConverter) =>
      new PieChartStatisticViewModel(settingsDao, ivyContext, pieChartAct, sharedPrefs, timeProvider, timeConverter),
  );
  static readonly deps = viewModelDeps(() => [
    SettingsDao,
    IvyWalletCtx,
    PieChartAct,
    SharedPrefs,
    TimeProvider,
    TimeConverter,
  ]);

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly ivyContext: IvyWalletCtx,
    private readonly pieChartAct: PieChartAct,
    private readonly sharedPrefs: SharedPrefs,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  private readonly treatTransfersAsIncomeExpense = mutableStateOf(false);
  private readonly transactionType = mutableStateOf(TransactionType.INCOME);
  private readonly period = mutableStateOf(TimePeriod());
  private readonly baseCurrency = mutableStateOf('');
  private readonly totalAmount = mutableDoubleStateOf(0.0);
  private readonly categoryAmounts = mutableStateOf<ImmutableList<CategoryAmount>>(persistentListOf());
  private readonly selectedCategory = mutableStateOf<SelectedCategory | null>(null);
  private readonly accountIdFilterList = mutableStateOf<ImmutableList<UUID>>(persistentListOf());
  private readonly showCloseButtonOnly = mutableStateOf(false);
  private readonly filterExcluded = mutableStateOf(false);
  private readonly transactions = mutableStateOf<ImmutableList<Transaction>>(persistentListOf());
  private readonly choosePeriodModal = mutableStateOf<ChoosePeriodModalData | null>(null);

  // @Composable
  override uiState(): PieChartStatisticState {
    return PieChartStatisticState({
      transactionType: this.getTransactionType(),
      period: this.getPeriod(),
      baseCurrency: this.getBaseCurrency(),
      totalAmount: this.getTotalAmount(),
      categoryAmounts: this.getCategoryAmounts(),
      selectedCategory: this.getSelectedCategory(),
      accountIdFilterList: this.getAccountIdFilterList(),
      showCloseButtonOnly: this.getShowCloseButtonOnly(),
      filterExcluded: this.getFilterExcluded(),
      transactions: this.getTransactions(),
      choosePeriodModal: this.getChoosePeriodModal(),
    });
  }

  // @Composable
  private getTransactionType(): TransactionType {
    return this.transactionType.value;
  }

  // @Composable
  private getPeriod(): TimePeriod {
    return this.period.value;
  }

  // @Composable
  private getBaseCurrency(): string {
    return this.baseCurrency.value;
  }

  // @Composable
  private getTotalAmount(): number {
    return this.totalAmount.value;
  }

  // @Composable
  private getCategoryAmounts(): ImmutableList<CategoryAmount> {
    return this.categoryAmounts.value;
  }

  // @Composable
  private getSelectedCategory(): SelectedCategory | null {
    return this.selectedCategory.value;
  }

  // @Composable
  private getAccountIdFilterList(): ImmutableList<UUID> {
    return this.accountIdFilterList.value;
  }

  // @Composable
  private getShowCloseButtonOnly(): boolean {
    return this.showCloseButtonOnly.value;
  }

  // @Composable
  private getFilterExcluded(): boolean {
    return this.filterExcluded.value;
  }

  // @Composable
  private getTransactions(): ImmutableList<Transaction> {
    return this.transactions.value;
  }

  // @Composable
  private getChoosePeriodModal(): ChoosePeriodModalData | null {
    return this.choosePeriodModal.value;
  }

  override onEvent(event: PieChartStatisticEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'OnSelectNextMonth':
            return yield* this.nextMonth();
          case 'OnSelectPreviousMonth':
            return yield* this.previousMonth();
          case 'OnSetPeriod':
            return yield* this.onSetPeriod(event.timePeriod);
          case 'OnShowMonthModal':
            return yield* this.configureMonthModal(event.timePeriod);
          case 'OnCategoryClicked':
            return yield* this.onCategoryClicked(event.category);
          case 'OnStart':
            return this.start(event.screen);
        }
      }),
    );
  }

  private start(screen: PieChartStatisticScreen): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.startInternally(
          this.ivyContext.selectedPeriod,
          screen.type,
          screen.accountList,
          screen.filterExcluded,
          screen.transactions,
          screen.treatTransfersAsIncomeExpense,
        );
      }),
    );
  }

  private startInternally(
    period: TimePeriod,
    type: TransactionType,
    accountIdFilterList: ImmutableList<UUID>,
    filterExclude: boolean,
    transactions: ImmutableList<Transaction>,
    transfersAsIncomeExpenseValue: boolean,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.initialise(period, type, accountIdFilterList, filterExclude, transactions);
      this.treatTransfersAsIncomeExpense.value = transfersAsIncomeExpenseValue;
      yield* this.load(period);
    });
  }

  private initialise(
    periodValue: TimePeriod,
    type: TransactionType,
    accountIdFilterListValue: ImmutableList<UUID>,
    filterExcludedValue: boolean,
    transactionsValue: ImmutableList<Transaction>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const settings = yield* ioThread(() => this.settingsDao.findFirst());
      const baseCurrencyValue = settings.currency;

      this.period.value = periodValue;
      this.transactionType.value = type;
      this.accountIdFilterList.value = accountIdFilterListValue;
      this.filterExcluded.value = filterExcludedValue;
      this.transactions.value = transactionsValue;
      this.showCloseButtonOnly.value = transactionsValue.length !== 0;
      this.baseCurrency.value = baseCurrencyValue;
    });
  }

  private load(periodValue: TimePeriod): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const type = this.transactionType.value;
      const accountIdFilterList = this.accountIdFilterList.value;
      const transactions = this.transactions.value;
      const baseCurrency = this.baseCurrency.value;
      const range = toRange(periodValue, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider);

      const treatTransferAsIncExp =
        this.sharedPrefs.getBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, false) &&
        accountIdFilterList.length !== 0 &&
        this.treatTransfersAsIncomeExpense.value;

      const pieChartActOutput = yield* ioThread(() =>
        this.pieChartAct.invoke(
          PieChartAct.Input({
            baseCurrency: baseCurrency,
            range: range,
            type: type,
            accountIdFilterList: accountIdFilterList,
            treatTransferAsIncExp: treatTransferAsIncExp,
            existingTransactions: transactions,
            showAccountTransfersCategory: accountIdFilterList.length !== 0,
          }),
        ),
      );

      const totalAmountValue = pieChartActOutput.totalAmount;
      const categoryAmountsValue = pieChartActOutput.categoryAmounts;

      this.period.value = periodValue;
      this.totalAmount.value = totalAmountValue;
      this.categoryAmounts.value = categoryAmountsValue;
      this.selectedCategory.value = null;
    });
  }

  private onSetPeriod(periodValue: TimePeriod): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.ivyContext.updateSelectedPeriodInMemory(periodValue);
      yield* this.load(periodValue);
    });
  }

  private nextMonth(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const month = this.period.value.month;
      const year = this.period.value.year ?? dateNowUTC().year();
      if (month != null) {
        yield* this.load(incrementMonthPeriod(month, this.ivyContext, 1, year));
      }
    });
  }

  private previousMonth(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const month = this.period.value.month;
      const year = this.period.value.year ?? dateNowUTC().year();
      if (month != null) {
        yield* this.load(incrementMonthPeriod(month, this.ivyContext, -1, year));
      }
    });
  }

  private configureMonthModal(timePeriod: TimePeriod | null): Effect.Effect<void> {
    return Effect.sync(() => {
      const choosePeriodModalData = timePeriod != null ? ChoosePeriodModalData({ period: timePeriod }) : null;

      this.choosePeriodModal.value = choosePeriodModalData;
    });
  }

  private onCategoryClicked(clickedCategory: Category | null): Effect.Effect<void> {
    return Effect.sync(() => {
      const selectedCategoryValue = kEquals(clickedCategory, this.selectedCategory.value?.category ?? null)
        ? null
        : clickedCategory != null
          ? SelectedCategory({ category: clickedCategory })
          : null;

      const existingCategoryAmounts = this.categoryAmounts.value;
      const newCategoryAmounts = toImmutableList(
        selectedCategoryValue != null
          ? sortedByDescending(
              sortedByDescending(existingCategoryAmounts, (it) => it.amount),
              (it) => kEquals(selectedCategoryValue.category, it.category),
            )
          : sortedByDescending(existingCategoryAmounts, (it) => it.amount),
      );

      this.selectedCategory.value = selectedCategoryValue;
      this.categoryAmounts.value = newCategoryAmounts;
    });
  }
}
