import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { stringResource } from '@ivy/compose/resources';
import { LaunchedEffect, mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { WriteBudgetDao } from '@ivy/data/db/dao/write/WriteBudgetDao';
import type { Category } from '@ivy/data/model/Category';
import type { Transaction } from '@ivy/data/model/Transaction';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { getAccountId, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import { sumOfSuspend } from '@ivy/frp/Utils';
import { maxOfOrNull, persistentListOf, sumOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { Unit } from '@ivy/kotlin/Kotlin';
import { abs } from '@ivy/kotlin/math';
import { toCloseTimeRange, type FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { parseAccountIds, parseCategoryIds, toEntity, type Budget } from '@ivy/legacy/datamodel/Budget';
import { BudgetCreator } from '@ivy/legacy/domain/deprecated/logic/BudgetCreator';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { BudgetsAct } from '@ivy/wallet/domain/action/budget/BudgetsAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { HistoryTrnsAct } from '@ivy/wallet/domain/action/transaction/HistoryTrnsAct';
import type { CreateBudgetData } from '@ivy/wallet/domain/deprecated/logic/model/CreateBudgetData';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { trnCurrency } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';
import type { BudgetModalData } from './BudgetModal';
import type { BudgetScreenEvent } from './BudgetScreenEvent';
import { BudgetScreenState } from './BudgetScreenState';
import { DisplayBudget } from './model/DisplayBudget';

/** @Stable @HiltViewModel */
export class BudgetViewModel extends ComposeViewModel<BudgetScreenState, BudgetScreenEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        SharedPrefs,
        WriteBudgetDao,
        BudgetCreator,
        IvyWalletCtx,
        AccountsAct,
        CategoryRepository,
        BudgetsAct,
        BaseCurrencyAct,
        HistoryTrnsAct,
        ExchangeAct,
        TimeProvider,
        TimeConverter,
      ] as const,
    (
      sharedPrefs,
      budgetWriter,
      budgetCreator,
      ivyContext,
      accountsAct,
      categoryRepository,
      budgetsAct,
      baseCurrencyAct,
      historyTrnsAct,
      exchangeAct,
      timeProvider,
      timeConverter,
    ) =>
      new BudgetViewModel(
        sharedPrefs,
        budgetWriter,
        budgetCreator,
        ivyContext,
        accountsAct,
        categoryRepository,
        budgetsAct,
        baseCurrencyAct,
        historyTrnsAct,
        exchangeAct,
        timeProvider,
        timeConverter,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    SharedPrefs,
    WriteBudgetDao,
    BudgetCreator,
    IvyWalletCtx,
    AccountsAct,
    CategoryRepository,
    BudgetsAct,
    BaseCurrencyAct,
    HistoryTrnsAct,
    ExchangeAct,
    TimeProvider,
    TimeConverter,
  ]);

  constructor(
    private readonly sharedPrefs: SharedPrefs,
    private readonly budgetWriter: WriteBudgetDao,
    private readonly budgetCreator: BudgetCreator,
    private readonly ivyContext: IvyWalletCtx,
    private readonly accountsAct: AccountsAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly budgetsAct: BudgetsAct,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly historyTrnsAct: HistoryTrnsAct,
    private readonly exchangeAct: ExchangeAct,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  private readonly baseCurrency = mutableStateOf('');
  private readonly timeRange = mutableStateOf<FromToTimeRange | null>(null);
  private readonly budgets = mutableStateOf<ImmutableList<DisplayBudget>>(persistentListOf());
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly categoryBudgetsTotal = mutableDoubleStateOf(0.0);
  private readonly appBudgetMax = mutableDoubleStateOf(0.0);
  private readonly totalRemainingBudget = mutableDoubleStateOf(0.0);
  private readonly reorderModalVisible = mutableStateOf(false);
  private readonly budgetModalData = mutableStateOf<BudgetModalData | null>(null);

  /** @Composable — a hook: call it during render. */
  override uiState(): BudgetScreenState {
    LaunchedEffect([], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return BudgetScreenState({
      baseCurrency: this.getBaseCurrency(),
      categories: this.getCategories(),
      accounts: this.getAccounts(),
      budgets: this.getBudgets(),
      categoryBudgetsTotal: this.getCategoryBudgetsTotal(),
      appBudgetMax: this.getAppBudgetMax(),
      totalRemainingBudgetText: this.getTotalRemainingBudgetText(),
      timeRange: this.getTimeRange(),
      reorderModalVisible: this.getReorderModalVisible(),
      budgetModalData: this.getBudgetModalData(),
    });
  }

  /** @Composable */
  private getBaseCurrency(): string {
    return this.baseCurrency.value;
  }

  /** @Composable */
  private getTimeRange(): FromToTimeRange | null {
    return this.timeRange.value;
  }

  /** @Composable */
  private getCategories(): ImmutableList<Category> {
    return this.categories.value;
  }

  /** @Composable */
  private getAccounts(): ImmutableList<Account> {
    return this.accounts.value;
  }

  /** @Composable */
  private getBudgets(): ImmutableList<DisplayBudget> {
    return this.budgets.value;
  }

  /** @Composable */
  private getReorderModalVisible(): boolean {
    return this.reorderModalVisible.value;
  }

  /** @Composable */
  private getCategoryBudgetsTotal(): number {
    return this.categoryBudgetsTotal.value;
  }

  /** @Composable */
  private getAppBudgetMax(): number {
    return this.appBudgetMax.value;
  }

  /** @Composable */
  private getTotalRemainingBudgetText(): string | null {
    const budgetExceeded = this.totalRemainingBudget.value < 0;
    if (this.categoryBudgetsTotal.value > 0) {
      return stringResource(
        budgetExceeded ? R.string.budget_exceeded_info : R.string.total_budget_info,
        format(abs(this.totalRemainingBudget.value), this.baseCurrency.value),
        this.baseCurrency.value,
      );
    } else {
      return null;
    }
  }

  /** @Composable */
  private getBudgetModalData(): BudgetModalData | null {
    return this.budgetModalData.value;
  }

  override onEvent(event: BudgetScreenEvent): void {
    switch (event._tag) {
      case 'OnCreateBudget': {
        this.createBudget(event.budgetData);
        break;
      }

      case 'OnEditBudget': {
        this.editBudget(event.budget);
        break;
      }

      case 'OnDeleteBudget': {
        this.deleteBudget(event.budget);
        break;
      }

      case 'OnReorder': {
        this.reorder(event.newOrder);
        break;
      }

      case 'OnReorderModalVisible': {
        this.reorderModalVisible.value = event.visible;
        break;
      }

      case 'OnBudgetModalData': {
        this.budgetModalData.value = event.budgetModalData;
        break;
      }
    }
  }

  private start(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());
        const accounts = yield* this.accountsAct.invoke(Unit);
        const baseCurrency = yield* this.baseCurrencyAct.invoke(Unit);
        const startDateOfMonth = this.ivyContext.initStartDayOfMonthInMemory(this.sharedPrefs);
        const timeRange = toRange(
          TimePeriod.currentMonth(startDateOfMonth),
          startDateOfMonth,
          this.timeConverter,
          this.timeProvider,
        );
        const budgets = yield* this.budgetsAct.invoke(Unit);

        this.appBudgetMax.value =
          maxOfOrNull(
            budgets.filter((it) => !isNotNullOrBlank(it.categoryIdsSerialized)),
            (it) => it.amount,
          ) ?? 0.0;

        this.categoryBudgetsTotal.value = sumOf(
          budgets.filter((it) => isNotNullOrBlank(it.categoryIdsSerialized)),
          (it) => it.amount,
        );

        this.budgets.value = yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const out: DisplayBudget[] = [];
            for (const it of budgets) {
              out.push(
                DisplayBudget({
                  budget: it,
                  spentAmount: yield* this.calculateSpentAmount(
                    it,
                    yield* this.historyTrnsAct.invoke(toCloseTimeRange(timeRange)),
                    baseCurrency,
                    accounts,
                  ),
                }),
              );
            }
            return toImmutableList(out);
          }),
        );
        this.totalRemainingBudget.value = calculateTotalRemainingBudget(
          this.budgets.value,
          this.categoryBudgetsTotal.value,
        );
        this.accounts.value = accounts;
        this.baseCurrency.value = baseCurrency;
        this.timeRange.value = timeRange;
      }),
    );
  }

  private calculateSpentAmount(
    budget: Budget,
    transactions: readonly Transaction[],
    baseCurrencyCode: string,
    accounts: readonly Account[],
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      // TODO: Re-work this by creating an FPAction for it
      const accountsFilter = parseAccountIds(budget);
      const categoryFilter = parseCategoryIds(budget);

      return yield* sumOfSuspend(
        transactions
          .filter((it) => accountsFilter.length === 0 || accountsFilter.includes(getAccountId(it)))
          .filter(
            (it) => categoryFilter.length === 0 || (it.category != null && categoryFilter.includes(it.category.value)),
          ),
        (it) =>
          Effect.gen({ self: this }, function* () {
            switch (it._tag) {
              case 'Income': {
                return 0.0; // ignore income
              }

              case 'Expense': {
                // increment spent amount
                return (
                  Option.getOrNull(
                    yield* this.exchangeAct.invoke(
                      ExchangeAct.Input({
                        data: ExchangeData({
                          baseCurrency: baseCurrencyCode,
                          fromCurrency: trnCurrency(it, accounts, baseCurrencyCode),
                        }),
                        amount: getValue(it),
                      }),
                    ),
                  )?.toDouble() ?? 0.0
                );
              }

              case 'Transfer': {
                // ignore transfers for simplicity
                return 0.0;
              }
            }
          }),
      );
    });
  }

  private createBudget(data: CreateBudgetData): void {
    this.viewModelScope.launch(
      this.budgetCreator.createBudget(data, () =>
        Effect.sync(() => {
          this.start();
        }),
      ),
    );
  }

  private editBudget(budget: Budget): void {
    this.viewModelScope.launch(
      this.budgetCreator.editBudget(budget, () =>
        Effect.sync(() => {
          this.start();
        }),
      ),
    );
  }

  private deleteBudget(budget: Budget): void {
    this.viewModelScope.launch(
      this.budgetCreator.deleteBudget(budget, () =>
        Effect.sync(() => {
          this.start();
        }),
      ),
    );
  }

  private reorder(newOrder: readonly DisplayBudget[]): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            for (const [index, item] of newOrder.entries()) {
              yield* this.budgetWriter.save({
                ...toEntity(item.budget),
                orderId: index,
                isSynced: false,
              });
            }
          }),
        );
        this.start();
      }),
    );
  }
}

export function calculateTotalRemainingBudget(
  budgets: ImmutableList<DisplayBudget>,
  categoryBudgetsTotal: number,
): number {
  return (
    categoryBudgetsTotal -
    sumOf(
      budgets.filter((it) => isNotNullOrBlank(it.budget.categoryIdsSerialized)),
      (it) => it.spentAmount,
    )
  );
}
