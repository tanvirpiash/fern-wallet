import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as Result from 'effect/Result';
import type { Context } from '@ivy/android/content/Context';
import type { LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { Category, CategoryId } from '@ivy/data/model/Category';
import type { Tag } from '@ivy/data/model/Tag';
import { type Transaction, TransactionId } from '@ivy/data/model/Transaction';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { getTransactionType, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import type { RootScreen } from '@ivy/domain/RootScreen';
import { Features } from '@ivy/domain/features/Features';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { filterSuspend } from '@ivy/frp/Utils';
import type { BigDecimal } from '@ivy/java/math';
import { ZoneId } from '@ivy/java/time';
import { Unit } from '@ivy/kotlin/Kotlin';
import {
  type ImmutableList,
  persistentListOf,
  sortedBy,
  sortedByDescending,
  toImmutableList,
} from '@ivy/kotlin/collections';
import { kDistinct } from '@ivy/kotlin/equals';
import type { Job } from '@ivy/kotlin/coroutines';
import { UUID } from '@ivy/kotlin/UUID';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { includes } from '@ivy/legacy/data/model/FromToTimeRange';
import { toRange } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { getISOFormattedDateTime, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { scopedIOThread, uiThread } from '@ivy/legacy/utils/MVVMExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { CalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { IncomeExpenseTransferPair } from '@ivy/wallet/domain/pure/data/IncomeExpenseTransferPair';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { trnCurrency } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';
import { orZero } from '@ivy/wallet/domain/pure/util/Utils';
import { Gray } from '@ivy/wallet/ui/theme/IvyColors';
import { type ReportFilter, validate } from './ReportFilter';
import type { ReportScreenEvent } from './ReportScreenEvent';
import { ReportScreenState } from './ReportScreenState';

// @Stable
// @HiltViewModel
export class ReportViewModel extends ComposeViewModel<ReportScreenState, ReportScreenEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        PlannedPaymentsLogic,
        TransactionRepository,
        IvyWalletCtx,
        ExchangeAct,
        AccountsAct,
        CategoryRepository,
        TrnsWithDateDivsAct,
        CalcTrnsIncomeExpenseAct,
        BaseCurrencyAct,
        TransactionMapper,
        TagRepository,
        ExportCsvUseCase,
        TimeProvider,
        TimeConverter,
        Features,
      ] as const,
    (
      plannedPaymentsLogic,
      transactionRepository,
      ivyContext,
      exchangeAct,
      accountsAct,
      categoryRepository,
      trnsWithDateDivsAct,
      calcTrnsIncomeExpenseAct,
      baseCurrencyAct,
      transactionMapper,
      tagRepository,
      exportCsvUseCase,
      timeProvider,
      timeConverter,
      features,
    ) =>
      new ReportViewModel(
        plannedPaymentsLogic,
        transactionRepository,
        ivyContext,
        exchangeAct,
        accountsAct,
        categoryRepository,
        trnsWithDateDivsAct,
        calcTrnsIncomeExpenseAct,
        baseCurrencyAct,
        transactionMapper,
        tagRepository,
        exportCsvUseCase,
        timeProvider,
        timeConverter,
        features,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    PlannedPaymentsLogic,
    TransactionRepository,
    IvyWalletCtx,
    ExchangeAct,
    AccountsAct,
    CategoryRepository,
    TrnsWithDateDivsAct,
    CalcTrnsIncomeExpenseAct,
    BaseCurrencyAct,
    TransactionMapper,
    TagRepository,
    ExportCsvUseCase,
    TimeProvider,
    TimeConverter,
    Features,
  ]);

  constructor(
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly transactionRepository: TransactionRepository,
    private readonly ivyContext: IvyWalletCtx,
    private readonly exchangeAct: ExchangeAct,
    private readonly accountsAct: AccountsAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly trnsWithDateDivsAct: TrnsWithDateDivsAct,
    private readonly calcTrnsIncomeExpenseAct: CalcTrnsIncomeExpenseAct,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly transactionMapper: TransactionMapper,
    private readonly tagRepository: TagRepository,
    private readonly exportCsvUseCase: ExportCsvUseCase,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
    private readonly features: Features,
  ) {
    super();
  }

  private readonly unSpecifiedCategory: Category = Category({
    name: NotBlankTrimmedString.unsafe(stringRes(R.string.unspecified)),
    color: ColorInt(Gray.toArgb()),
    icon: null,
    id: CategoryId(UUID.randomUUID()),
    orderNum: 0.0,
  });
  private readonly baseCurrency = mutableStateOf('');
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly historyIncomeExpense = mutableStateOf(IncomeExpenseTransferPair.zero());
  private readonly filter = mutableStateOf<ReportFilter | null>(null);
  private readonly balance = mutableDoubleStateOf(0.0);
  private readonly income = mutableDoubleStateOf(0.0);
  private readonly expenses = mutableDoubleStateOf(0.0);
  private readonly upcomingIncome = mutableDoubleStateOf(0.0);
  private readonly upcomingExpenses = mutableDoubleStateOf(0.0);
  private readonly overdueIncome = mutableDoubleStateOf(0.0);
  private readonly overdueExpenses = mutableDoubleStateOf(0.0);
  private readonly history = mutableStateOf<ImmutableList<TransactionHistoryItem>>(persistentListOf());
  private readonly upcomingTransactions = mutableStateOf<ImmutableList<LegacyTransaction>>(persistentListOf());
  private readonly overdueTransactions = mutableStateOf<ImmutableList<LegacyTransaction>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly upcomingExpanded = mutableStateOf(false);
  private readonly overdueExpanded = mutableStateOf(false);
  private readonly loading = mutableStateOf(false);
  private readonly accountIdFilters = mutableStateOf<ImmutableList<UUID>>(persistentListOf());
  private readonly transactions = mutableStateOf<ImmutableList<LegacyTransaction>>(persistentListOf());
  private readonly filterOverlayVisible = mutableStateOf(false);
  private readonly showTransfersAsIncExpCheckbox = mutableStateOf(false);
  private readonly treatTransfersAsIncExp = mutableStateOf(false);
  private readonly allTags = mutableStateOf<ImmutableList<Tag>>(persistentListOf());

  private tagSearchJob: Job | null = null;
  private readonly tagSearchDebounceTimeInMills: number = 500;

  // @Composable
  getShouldShowAccountSpecificColorInTransactions(): boolean {
    return this.features.showAccountColorsInTransactions.asEnabledState();
  }

  // @Composable
  override uiState(): ReportScreenState {
    LaunchedEffect([Unit], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return ReportScreenState({
      categories: this.categories.value,
      accounts: this.accounts.value,
      accountIdFilters: this.accountIdFilters.value,
      balance: this.balance.value,
      baseCurrency: this.baseCurrency.value,
      expenses: this.expenses.value,
      filter: this.filter.value,
      filterOverlayVisible: this.filterOverlayVisible.value,
      history: this.history.value,
      income: this.income.value,
      loading: this.loading.value,
      overdueExpanded: this.overdueExpanded.value,
      overdueExpenses: this.overdueExpenses.value,
      overdueIncome: this.overdueIncome.value,
      overdueTransactions: this.overdueTransactions.value,
      showTransfersAsIncExpCheckbox: this.showTransfersAsIncExpCheckbox.value,
      transactions: this.transactions.value,
      treatTransfersAsIncExp: this.treatTransfersAsIncExp.value,
      upcomingExpanded: this.upcomingExpanded.value,
      upcomingExpenses: this.upcomingExpenses.value,
      upcomingIncome: this.upcomingIncome.value,
      upcomingTransactions: this.upcomingTransactions.value,
      allTags: this.allTags.value,
      showAccountColorsInTransactions: this.getShouldShowAccountSpecificColorInTransactions(),
    });
  }

  override onEvent(event: ReportScreenEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'OnFilter':
            return yield* this.setFilter(event.filter);
          case 'OnExport':
            return yield* this.export(event.context);
          case 'OnPayOrGet':
            return yield* this.payOrGet(event.transaction);
          case 'SkipTransaction':
            return yield* this.skipTransaction(event.transaction);
          case 'SkipTransactions':
            return yield* this.skipTransactions(event.transactions);
          case 'OnPayOrGetLegacy':
            return yield* this.payOrGetLegacy(event.transaction);
          case 'SkipTransactionLegacy':
            return yield* this.skipTransactionLegacy(event.transaction);
          case 'SkipTransactionsLegacy':
            return yield* this.skipTransactionsLegacy(event.transactions);
          case 'OnOverdueExpanded':
            return this.setOverdueExpandedValue(event.overdueExpanded);
          case 'OnUpcomingExpanded':
            return this.setUpcomingExpandedValue(event.upcomingExpanded);
          case 'OnFilterOverlayVisible':
            return this.setFilterOverlayVisibleValue(event.filterOverlayVisible);
          case 'OnTreatTransfersAsIncomeExpense':
            return this.onTreatTransfersAsIncomeExpense(event.transfersAsIncomeExpense);

          case 'OnTagSearch':
            return yield* this.onTagSearch(event.data);
        }
      }),
    );
  }

  private onTagSearch(query: string): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // withContext(Dispatchers.IO) {
      if (this.tagSearchJob != null) yield* this.tagSearchJob.cancelAndJoin();
      yield* Effect.sleep(`${this.tagSearchDebounceTimeInMills} millis`); // Debounce effect
      const job = this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          const result = NotBlankTrimmedString.from(toLowerCaseLocal(query));
          if (Result.isSuccess(result)) {
            this.allTags.value = toImmutableList(yield* this.tagRepository.findByText(result.success.value));
          } else {
            this.allTags.value = toImmutableList(yield* this.tagRepository.findAll());
          }
        }),
      );
      this.tagSearchJob = job;
      // NOTE(port): `withContext` waits for the child `launch` to complete.
      yield* job.join();
      // }
    });
  }

  private start(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.baseCurrency.value = yield* this.baseCurrencyAct.invoke(Unit);
        this.accounts.value = yield* this.accountsAct.invoke(Unit);
        this.categories.value = toImmutableList([
          this.unSpecifiedCategory,
          ...(yield* this.categoryRepository.findAll()),
        ]);
        this.allTags.value = toImmutableList(yield* this.tagRepository.findAll());
      }),
    );
  }

  private setFilter(reportFilter: ReportFilter | null): Effect.Effect<void> {
    return scopedIOThread((_scope) =>
      Effect.gen({ self: this }, function* () {
        if (reportFilter == null) {
          this.setReportValues(
            0.0,
            0.0,
            IncomeExpenseTransferPair.zero(),
            IncomeExpenseTransferPair.zero(),
            persistentListOf(),
            persistentListOf(),
            persistentListOf(),
            yield* this.accountsAct.invoke(Unit),
            this.filter.value,
            persistentListOf(),
            persistentListOf(),
            0.0,
          );
          return;
        }

        if (!validate(reportFilter)) return;
        const tempAccounts = reportFilter.accounts;
        const baseCurrency = this.baseCurrency.value;
        this.loading.value = true;

        const transactionsList = yield* this.filterTransactions(baseCurrency, tempAccounts, reportFilter);

        const tempHistory = sortedByDescending(transactionsList, (it) => it.time);

        // NOTE(port): `scope.async {}` -> a forked child fiber, awaited with `Fiber.join`.
        const historyWithDateDividers = yield* Effect.forkChild(
          this.trnsWithDateDivsAct.invoke(
            TrnsWithDateDivsAct.Input({
              baseCurrency: baseCurrency,
              transactions: tempHistory,
            }),
          ),
        );

        this.historyIncomeExpense.value = yield* this.calcTrnsIncomeExpenseAct.invoke(
          CalcTrnsIncomeExpenseAct.Input({
            transactions: tempHistory,
            accounts: tempAccounts,
            baseCurrency: baseCurrency,
          }),
        );

        const tempIncome =
          this.historyIncomeExpense.value.income.toDouble() +
          (this.treatTransfersAsIncExp.value ? this.historyIncomeExpense.value.transferIncome.toDouble() : 0.0);

        const tempExpenses =
          this.historyIncomeExpense.value.expense.toDouble() +
          (this.treatTransfersAsIncExp.value ? this.historyIncomeExpense.value.transferExpense.toDouble() : 0.0);

        const tempBalance = this.calculateBalance(this.historyIncomeExpense.value).toDouble();

        const accountFilterIdList = yield* Effect.forkChild(
          Effect.sync(() => reportFilter.accounts.map((it) => it.id)),
        );

        const timeNowUTC_ = timeNowUTC();

        // Upcoming
        const upcomingTransactionsList = toImmutableList(
          sortedBy(
            transactionsList.filter(
              (it) => !it.settled && it.time.atZone(ZoneId.systemDefault()).toLocalDateTime().isAfter(timeNowUTC_),
            ),
            (it) => it.time,
          ),
        );

        const upcomingIncomeExpense = yield* this.calcTrnsIncomeExpenseAct.invoke(
          CalcTrnsIncomeExpenseAct.Input({
            transactions: upcomingTransactionsList,
            accounts: tempAccounts,
            baseCurrency: baseCurrency,
          }),
        );
        // Overdue
        const overdue = toImmutableList(
          sortedByDescending(
            transactionsList.filter(
              (it) => !it.settled && it.time.atZone(ZoneId.systemDefault()).toLocalDateTime().isBefore(timeNowUTC_),
            ),
            (it) => it.time,
          ),
        );
        const overdueIncomeExpense = yield* this.calcTrnsIncomeExpenseAct.invoke(
          CalcTrnsIncomeExpenseAct.Input({
            transactions: overdue,
            accounts: tempAccounts,
            baseCurrency: baseCurrency,
          }),
        );

        this.setReportValues(
          tempIncome,
          tempExpenses,
          upcomingIncomeExpense,
          overdueIncomeExpense,
          toImmutableList(yield* Fiber.join(historyWithDateDividers)),
          toImmutableList(upcomingTransactionsList.map((it) => toLegacy(it, this.transactionMapper))),
          toImmutableList(overdue.map((it) => toLegacy(it, this.transactionMapper))),
          toImmutableList(tempAccounts),
          reportFilter,
          toImmutableList(yield* Fiber.join(accountFilterIdList)),
          toImmutableList(transactionsList.map((it) => toLegacy(it, this.transactionMapper))),
          tempBalance,
        );

        this.loading.value = false;
      }),
    );
  }

  private setReportValues(
    income: number,
    expense: number,
    upcomingIncomeExpenseTransferPair: IncomeExpenseTransferPair,
    overDueIncomeExpenseTransferPair: IncomeExpenseTransferPair,
    history: ImmutableList<TransactionHistoryItem>,
    upcomingTransactions: ImmutableList<LegacyTransaction>,
    overdueTransactions: ImmutableList<LegacyTransaction>,
    accounts: ImmutableList<Account>,
    reportFilter: ReportFilter | null = null,
    accountIdFilters: ImmutableList<UUID>,
    transactions: ImmutableList<LegacyTransaction>,
    balanceValue: number,
  ): void {
    this.income.value = income;
    this.expenses.value = expense;
    this.upcomingExpenses.value = upcomingIncomeExpenseTransferPair.expense.toDouble();
    this.upcomingIncome.value = upcomingIncomeExpenseTransferPair.income.toDouble();
    this.overdueIncome.value = overDueIncomeExpenseTransferPair.income.toDouble();
    this.overdueExpenses.value = overDueIncomeExpenseTransferPair.expense.toDouble();
    this.history.value = history;
    this.upcomingTransactions.value = upcomingTransactions;
    this.overdueTransactions.value = overdueTransactions;
    this.accounts.value = accounts;
    this.filter.value = reportFilter;
    this.accountIdFilters.value = accountIdFilters;
    this.transactions.value = transactions;
    this.balance.value = balanceValue;
    this.showTransfersAsIncExpCheckbox.value = reportFilter?.trnTypes?.includes(TransactionType.TRANSFER) ?? false;
  }

  private filterTransactions(
    baseCurrency: string,
    accounts: readonly Account[],
    filter: ReportFilter,
  ): Effect.Effect<ImmutableList<Transaction>> {
    return Effect.gen({ self: this }, function* () {
      const filterAccountIds = filter.accounts.map((it) => it.id);
      const filterCategoryIds = filter.categories.map((it) =>
        it.id.value === this.unSpecifiedCategory.id.value ? null : it.id,
      );
      const filterRange =
        filter.period != null
          ? toRange(filter.period, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider)
          : null;

      const transactions: readonly Transaction[] =
        filter.includedTags.length !== 0
          ? yield* this.transactionRepository.findByIds(
              kDistinct(
                Array.from((yield* this.tagRepository.findByAllAssociatedIdForTagId(filter.includedTags)).values())
                  .flatMap((it) => it)
                  .map((it) => TransactionId(it.associatedId.value)),
              ),
            )
          : yield* this.transactionRepository.findAll();

      const excludeableByTagTransactionsIds: readonly TransactionId[] =
        filter.excludedTags.length !== 0
          ? (yield* this.transactionRepository.findByIds(
              kDistinct(
                Array.from(
                  (yield* this.tagRepository.findByAllAssociatedIdForTagId(filter.excludedTags)).values(),
                ).flatMap((it) => it),
              ).map((it) => TransactionId(it.associatedId.value)),
            )).map((it) => it.id)
          : [];

      const byAmount = yield* filterSuspend(
        transactions
          .filter((it) => !excludeableByTagTransactionsIds.includes(it.id))
          .filter((it) => filter.trnTypes.includes(getTransactionType(it)))
          .filter((it) => {
            // Filter by Time Period

            if (filterRange == null) return false;

            return includes(filterRange, it.time);
          })
          .filter((trn) => {
            // Filter by Accounts
            switch (trn._tag) {
              case 'Transfer':
                return (
                  filterAccountIds.includes(trn.fromAccount.value) || // Transfers Out
                  filterAccountIds.includes(trn.toAccount.value) // Transfers In
                );

              case 'Expense':
                return filterAccountIds.includes(trn.account.value);

              case 'Income':
                return filterAccountIds.includes(trn.account.value);
            }
          })
          .filter((trn) => {
            // Filter by Categories

            return filterCategoryIds.includes(trn.category) || getTransactionType(trn) === TransactionType.TRANSFER;
          }),
        (it) =>
          Effect.gen({ self: this }, function* () {
            // Filter by Amount
            // !NOTE: Amount must be converted to baseCurrency amount

            const trnAmountBaseCurrency = orZero(
              yield* this.exchangeAct.invoke(
                ExchangeAct.Input({
                  data: ExchangeData({
                    baseCurrency: baseCurrency,
                    fromCurrency: trnCurrency(it, accounts, baseCurrency),
                  }),
                  amount: getValue(it),
                }),
              ),
            ).toDouble();

            return (
              (filter.minAmount == null || trnAmountBaseCurrency >= filter.minAmount) &&
              (filter.maxAmount == null || trnAmountBaseCurrency <= filter.maxAmount)
            );
          }),
      );

      return toImmutableList(
        byAmount
          .filter((it) => {
            // Filter by Included Keywords

            const includeKeywords = filter.includeKeywords;
            if (includeKeywords.length === 0) return true;

            const title = it.title;
            if (title != null) {
              for (const keyword of includeKeywords) {
                if (this.containsLowercase(title.value, keyword)) {
                  return true;
                }
              }
            }

            const description = it.description;
            if (description != null) {
              for (const keyword of includeKeywords) {
                if (this.containsLowercase(description.value, keyword)) {
                  return true;
                }
              }
            }

            return false;
          })
          .filter((it) => {
            // Filter by Excluded Keywords

            const excludedKeywords = filter.excludeKeywords;
            if (excludedKeywords.length === 0) return true;

            const title = it.title;
            if (title != null) {
              for (const keyword of excludedKeywords) {
                if (this.containsLowercase(title.value, keyword)) {
                  return false;
                }
              }
            }
            const description = it.description;
            if (description != null) {
              for (const keyword of excludedKeywords) {
                if (this.containsLowercase(description.value, keyword)) {
                  return false;
                }
              }
            }
            return true;
          }),
      );
    });
  }

  private containsLowercase(self: string, anotherString: string): boolean {
    return toLowerCaseLocal(self).includes(toLowerCaseLocal(anotherString));
  }

  private calculateBalance(incomeExpenseTransferPair: IncomeExpenseTransferPair): BigDecimal {
    return incomeExpenseTransferPair.income
      .plus(incomeExpenseTransferPair.transferIncome)
      .minus(incomeExpenseTransferPair.expense)
      .minus(incomeExpenseTransferPair.transferExpense);
  }

  private export(context: Context): Effect.Effect<void> {
    return Effect.sync(() => {
      const filter = this.filter.value;
      if (filter == null) return;
      if (!validate(filter)) return;

      this.ivyContext.createNewFile(`IvyWalletReport-${getISOFormattedDateTime(timeNowUTC())}.csv`, (fileUri) => {
        this.viewModelScope.launch(
          Effect.gen({ self: this }, function* () {
            this.loading.value = true;

            yield* this.exportCsvUseCase.exportToFile(fileUri, () =>
              this.filterTransactions(this.baseCurrency.value, this.accounts.value, filter),
            );

            // NOTE(port): Kotlin casts the activity `Context` to `RootScreen` (see `rootScreen()` in
            // @ivy/legacy/IvyComposeApp); this only works where the app passes its RootScreen as the context.
            (context as unknown as RootScreen).shareCSVFile(fileUri);

            this.loading.value = false;
          }),
        );
      });
    });
  }

  private setUpcomingExpandedValue(expanded: boolean): void {
    this.upcomingExpanded.value = expanded;
  }

  private setOverdueExpandedValue(expanded: boolean): void {
    this.overdueExpanded.value = expanded;
  }

  private payOrGet(transaction: Transaction): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGet(transaction, undefined, undefined, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }

  /** @deprecated Uses legacy Transaction */
  private payOrGetLegacy(transaction: LegacyTransaction): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGetLegacy(transaction, undefined, undefined, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }

  private setFilterOverlayVisibleValue(visible: boolean): void {
    this.filterOverlayVisible.value = visible;
  }

  private onTreatTransfersAsIncomeExpense(transfersAsIncExp: boolean): void {
    this.income.value =
      this.historyIncomeExpense.value.income.toDouble() +
      (transfersAsIncExp ? this.historyIncomeExpense.value.transferIncome.toDouble() : 0.0);
    this.expenses.value =
      this.historyIncomeExpense.value.expense.toDouble() +
      (transfersAsIncExp ? this.historyIncomeExpense.value.transferExpense.toDouble() : 0.0);
    this.treatTransfersAsIncExp.value = transfersAsIncExp;
  }

  private skipTransaction(transaction: Transaction): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGet(transaction, undefined, true, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }

  /** @deprecated Uses legacy Transaction */
  private skipTransactionLegacy(transaction: LegacyTransaction): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGetLegacy(transaction, undefined, true, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }

  private skipTransactions(transactions: readonly Transaction[]): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGet(transactions, undefined, true, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }

  /** @deprecated Uses legacy Transaction */
  private skipTransactionsLegacy(transactions: readonly LegacyTransaction[]): Effect.Effect<void> {
    return uiThread(() =>
      this.plannedPaymentsLogic.payOrGetLegacy(transactions, undefined, true, () =>
        Effect.gen({ self: this }, function* () {
          this.start();
          yield* this.setFilter(this.filter.value);
        }),
      ),
    );
  }
}
