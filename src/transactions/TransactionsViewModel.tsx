import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { router } from 'expo-router';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { type MutableState, mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { WritePlannedPaymentRuleDao } from '@ivy/data/db/dao/write/WritePlannedPaymentRuleDao';
import { AccountId } from '@ivy/data/model/Account';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { Features } from '@ivy/domain/features/Features';
import { then } from '@ivy/frp/Composition';
import { toBigDecimal } from '@ivy/java/math';
import { type ImmutableList, mapNotNull, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import { error, nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { type TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { toCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import { toImmutableLegacyTags, toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { computationThread, ioThread } from '@ivy/legacy/utils/MVVMExt';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import type { TransactionsScreen } from '@ivy/navigation/Screens';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { R } from '@ivy/R';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { LegacyTrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import { WalletCategoryLogic } from '@ivy/wallet/domain/deprecated/logic/WalletCategoryLogic';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import type { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import type { TransactionsEvent } from './TransactionsEvent';
import { TransactionsState } from './TransactionsState';

/** @Stable @HiltViewModel */
export class TransactionsViewModel extends ComposeViewModel<TransactionsState, TransactionsEvent> {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone; navigation
  // goes through `router`.
  static readonly make = viewModelFactory(
    () =>
      [
        AccountRepository,
        AccountDao,
        CategoryRepository,
        IvyWalletCtx,
        WalletAccountLogic,
        WalletCategoryLogic,
        CategoryCreator,
        AccountCreator,
        PlannedPaymentsLogic,
        SharedPrefs,
        AccountsAct,
        AccTrnsAct,
        LegacyTrnsWithDateDivsAct,
        BaseCurrencyAct,
        CalcAccBalanceAct,
        CalcAccIncomeExpenseAct,
        LegacyCalcTrnsIncomeExpenseAct,
        ExchangeAct,
        TransactionRepository,
        WritePlannedPaymentRuleDao,
        TransactionMapper,
        TagRepository,
        TimeProvider,
        TimeConverter,
        Features,
      ] as const,
    (...deps) => new TransactionsViewModel(...deps),
  );

  static readonly deps = viewModelDeps(() => [
    AccountRepository,
    AccountDao,
    CategoryRepository,
    IvyWalletCtx,
    WalletAccountLogic,
    WalletCategoryLogic,
    CategoryCreator,
    AccountCreator,
    PlannedPaymentsLogic,
    SharedPrefs,
    AccountsAct,
    AccTrnsAct,
    LegacyTrnsWithDateDivsAct,
    BaseCurrencyAct,
    CalcAccBalanceAct,
    CalcAccIncomeExpenseAct,
    LegacyCalcTrnsIncomeExpenseAct,
    ExchangeAct,
    TransactionRepository,
    WritePlannedPaymentRuleDao,
    TransactionMapper,
    TagRepository,
    TimeProvider,
    TimeConverter,
    Features,
  ]);

  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly accountDao: AccountDao,
    private readonly categoryRepository: CategoryRepository,
    private readonly ivyContext: IvyWalletCtx,
    private readonly accountLogic: WalletAccountLogic,
    private readonly categoryLogic: WalletCategoryLogic,
    private readonly categoryCreator: CategoryCreator,
    private readonly accountCreator: AccountCreator,
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly sharedPrefs: SharedPrefs,
    private readonly accountsAct: AccountsAct,
    private readonly accTrnsAct: AccTrnsAct,
    private readonly trnsWithDateDivsAct: LegacyTrnsWithDateDivsAct,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly calcAccBalanceAct: CalcAccBalanceAct,
    private readonly calcAccIncomeExpenseAct: CalcAccIncomeExpenseAct,
    private readonly calcTrnsIncomeExpenseAct: LegacyCalcTrnsIncomeExpenseAct,
    private readonly exchangeAct: ExchangeAct,
    private readonly transactionRepository: TransactionRepository,
    private readonly plannedPaymentRuleWriter: WritePlannedPaymentRuleDao,
    private readonly transactionMapper: TransactionMapper,
    private readonly tagRepository: TagRepository,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
    private readonly features: Features,
  ) {
    super();
    // NOTE(port): initialized here (not as a field initializer) because it reads the constructor-injected
    // `ivyContext`; field initializers may run before parameter properties are assigned (Babel/define semantics).
    this.period = mutableStateOf(ivyContext.selectedPeriod);
  }

  private readonly period: MutableState<TimePeriod>;
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<LegacyAccount>>(persistentListOf());
  private readonly baseCurrency = mutableStateOf('');
  private readonly currency = mutableStateOf('');
  private readonly balance = mutableDoubleStateOf(0.0);
  private readonly balanceBaseCurrency = mutableStateOf<number | null>(null);
  private readonly income = mutableDoubleStateOf(0.0);
  private readonly expenses = mutableDoubleStateOf(0.0);

  // Upcoming
  private readonly upcoming = mutableStateOf<ImmutableList<Transaction>>(persistentListOf());
  private readonly upcomingIncome = mutableDoubleStateOf(0.0);
  private readonly upcomingExpenses = mutableDoubleStateOf(0.0);
  private readonly upcomingExpanded = mutableStateOf(false);

  // Overdue
  private readonly overdue = mutableStateOf<ImmutableList<Transaction>>(persistentListOf());
  private readonly overdueIncome = mutableDoubleStateOf(0.0);
  private readonly overdueExpenses = mutableDoubleStateOf(0.0);
  private readonly overdueExpanded = mutableStateOf(true);

  // History
  private readonly history = mutableStateOf<ImmutableList<TransactionHistoryItem>>(persistentListOf());

  private readonly account = mutableStateOf<LegacyAccount | null>(null);
  private readonly category = mutableStateOf<Category | null>(null);
  private readonly initWithTransactions = mutableStateOf(false);
  private readonly treatTransfersAsIncomeExpense = mutableStateOf(false);
  private readonly accountNameConfirmation = mutableStateOf(selectEndTextFieldValue(''));
  private readonly enableDeletionButton = mutableStateOf(false);
  private readonly skipAllModalVisible = mutableStateOf(false);
  private readonly deleteModal1Visible = mutableStateOf(false);
  private readonly choosePeriodModal = mutableStateOf<ChoosePeriodModalData | null>(null);

  /** @Composable */
  override uiState(): TransactionsState {
    return TransactionsState({
      period: this.getPeriod(),
      baseCurrency: this.getBaseCurrency(),
      currency: this.getCurrency(),
      categories: this.getCategories(),
      accounts: this.getAccounts(),
      account: this.getAccount(),
      category: this.getCategory(),
      balance: this.getBalance(),
      balanceBaseCurrency: this.getBalanceBaseCurrency(),
      income: this.getIncome(),
      expenses: this.getExpenses(),
      initWithTransactions: this.getInitWithTransactions(),
      treatTransfersAsIncomeExpense: this.getTreatTransfersAsIncomeExpense(),
      history: this.getHistory(),
      upcoming: this.getUpcoming(),
      upcomingExpanded: this.getUpcomingExpanded(),
      upcomingIncome: this.getUpcomingIncome(),
      upcomingExpenses: this.getUpcomingExpenses(),
      overdue: this.getOverdue(),
      overdueExpanded: this.getOverdueExpanded(),
      overdueIncome: this.getOverdueIncome(),
      overdueExpenses: this.getOverdueExpenses(),
      enableDeletionButton: this.getEnableDeletionButton(),
      skipAllModalVisible: this.getSkipAllModalVisible(),
      deleteModal1Visible: this.getDeleteModal1Visible(),
      choosePeriodModal: this.getChoosePeriodModal(),
      showAccountColorsInTransactions: this.getShouldShowAccountSpecificColorInTransactions(),
    });
  }

  /** @Composable — a hook (reads the feature flag state). */
  getShouldShowAccountSpecificColorInTransactions(): boolean {
    return this.features.showAccountColorsInTransactions.asEnabledState();
  }

  /** @Composable */
  private getPeriod(): TimePeriod {
    return this.period.value;
  }

  /** @Composable */
  private getBaseCurrency(): string {
    return this.baseCurrency.value;
  }

  /** @Composable */
  private getAccount(): LegacyAccount | null {
    return this.account.value;
  }

  /** @Composable */
  private getCurrency(): string {
    return this.currency.value;
  }

  /** @Composable */
  private getCategories(): ImmutableList<Category> {
    return this.categories.value;
  }

  /** @Composable */
  private getAccounts(): ImmutableList<LegacyAccount> {
    return this.accounts.value;
  }

  /** @Composable */
  private getCategory(): Category | null {
    return this.category.value;
  }

  /** @Composable */
  private getBalance(): number {
    return this.balance.value;
  }

  /** @Composable */
  private getBalanceBaseCurrency(): number | null {
    return this.balanceBaseCurrency.value;
  }

  /** @Composable */
  private getIncome(): number {
    return this.income.value;
  }

  /** @Composable */
  private getExpenses(): number {
    return this.expenses.value;
  }

  /** @Composable */
  private getInitWithTransactions(): boolean {
    return this.initWithTransactions.value;
  }

  /** @Composable */
  private getTreatTransfersAsIncomeExpense(): boolean {
    return this.treatTransfersAsIncomeExpense.value;
  }

  /** @Composable */
  private getUpcomingExpenses(): number {
    return this.upcomingExpenses.value;
  }

  /** @Composable */
  private getUpcoming(): ImmutableList<Transaction> {
    return this.upcoming.value;
  }

  /** @Composable */
  private getUpcomingExpanded(): boolean {
    return this.upcomingExpanded.value;
  }

  /** @Composable */
  private getUpcomingIncome(): number {
    return this.upcomingIncome.value;
  }

  /** @Composable */
  private getHistory(): ImmutableList<TransactionHistoryItem> {
    return this.history.value;
  }

  /** @Composable */
  private getOverdue(): ImmutableList<Transaction> {
    return this.overdue.value;
  }

  /** @Composable */
  private getOverdueExpanded(): boolean {
    return this.overdueExpanded.value;
  }

  /** @Composable */
  private getOverdueIncome(): number {
    return this.overdueIncome.value;
  }

  /** @Composable */
  private getOverdueExpenses(): number {
    return this.overdueExpenses.value;
  }

  /** @Composable */
  private getEnableDeletionButton(): boolean {
    return this.enableDeletionButton.value;
  }

  /** @Composable */
  private getSkipAllModalVisible(): boolean {
    return this.skipAllModalVisible.value;
  }

  /** @Composable */
  private getDeleteModal1Visible(): boolean {
    return this.deleteModal1Visible.value;
  }

  /** @Composable */
  private getChoosePeriodModal(): ChoosePeriodModalData | null {
    return this.choosePeriodModal.value;
  }

  override onEvent(event: TransactionsEvent): void {
    switch (event._tag) {
      case 'Delete':
        this.delete(event.screen);
        break;
      case 'EditAccount':
        this.editAccount(event.screen, event.account, event.newBalance);
        break;

      case 'EditCategory':
        this.editCategory(event.updatedCategory);
        break;
      case 'NextMonth':
        this.nextMonth(event.screen);
        break;
      case 'PayOrGet':
        this.payOrGet(event.screen, event.transaction);
        break;
      case 'PreviousMonth':
        this.previousMonth(event.screen);
        break;
      case 'SetPeriod':
        this.setPeriod(event.screen, event.period);
        break;
      case 'SkipTransaction':
        this.skipTransaction(event.screen, event.transaction);
        break;
      case 'SkipTransactions':
        this.skipTransactions(event.screen, event.transactions);
        break;

      case 'UpdateAccountDeletionState':
        this.updateAccountDeletionState(event.confirmationText);
        break;

      case 'SetOverdueExpanded':
        this.setOverdueExpanded(event.expanded);
        break;
      case 'SetUpcomingExpanded':
        this.setUpcomingExpanded(event.expanded);
        break;
      case 'SetSkipAllModalVisible':
        this.setSkipAllModalVisible(event.visible);
        break;
      case 'OnDeleteModal1Visible':
        this.setDeleteModal1Visible(event.delete);
        break;
      case 'OnChoosePeriodModalData':
        this.setChoosePeriodModalData(event.data);
        break;
    }
  }

  private initForAccount(accountId: UUID): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const initialAccount = yield* ioThread(() =>
        Effect.map(
          this.accountDao.findById(accountId),
          (it) => (it != null ? accountToLegacyDomain(it) : null) ?? error('account not found'),
        ),
      );
      this.account.value = initialAccount;
      const range = toRange(this.period.value, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider);

      if (isNotNullOrBlank(initialAccount.currency)) {
        this.currency.value = nn(initialAccount.currency);
      }

      const account = (yield* this.accountRepository.findById(AccountId(accountId))) ?? error('account not found');

      const balanceValue = (yield* this.calcAccBalanceAct.invoke(
        CalcAccBalanceAct.Input({
          account: account,
        }),
      )).balance.toDouble();
      this.balance.value = balanceValue;
      if (this.baseCurrency.value !== this.currency.value) {
        this.balanceBaseCurrency.value =
          Option.getOrNull(
            yield* this.exchangeAct.invoke(
              ExchangeAct.Input({
                data: ExchangeData({
                  baseCurrency: this.baseCurrency.value,
                  fromCurrency: Option.fromNullishOr(this.currency.value),
                }),
                amount: toBigDecimal(balanceValue),
              }),
            ),
          )?.toDouble() ?? null;
      }

      const includeTransfersInCalc = this.sharedPrefs.getBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, false);

      const incomeExpensePair = (yield* this.calcAccIncomeExpenseAct.invoke(
        CalcAccIncomeExpenseAct.Input({
          account: account,
          range: toCloseTimeRange(range),
          includeTransfersInCalc: includeTransfersInCalc,
        }),
      )).incomeExpensePair;
      this.income.value = incomeExpensePair.income.toDouble();
      this.expenses.value = incomeExpensePair.expense.toDouble();

      // NOTE(port): `accTrnsAct then { … }` hoisted into a local (FRP inference).
      const historyAct = then(this.accTrnsAct, (it: DomainTransaction[]) =>
        Effect.gen({ self: this }, function* () {
          // with(transactionMapper) { it.map { … } }
          const transactions: Transaction[] = [];
          for (const trn of it) {
            const tags = toImmutableLegacyTags(yield* this.tagRepository.findByIds(trn.tags));
            transactions.push(toLegacyDomain(this.transactionMapper.toEntity(trn), /* tags = */ tags));
          }
          return yield* this.trnsWithDateDivsAct.invoke(
            LegacyTrnsWithDateDivsAct.Input({
              baseCurrency: this.baseCurrency.value,
              transactions: transactions,
            }),
          );
        }),
      );
      this.history.value = toImmutableList(
        yield* historyAct(
          AccTrnsAct.Input({
            accountId: initialAccount.id,
            range: toCloseTimeRange(range),
          }),
        ),
      );

      // Upcoming
      this.upcomingIncome.value = yield* ioThread(() =>
        this.accountLogic.calculateUpcomingIncome(initialAccount, range),
      );

      this.upcomingExpenses.value = yield* ioThread(() =>
        this.accountLogic.calculateUpcomingExpenses(initialAccount, range),
      );

      this.upcoming.value = yield* ioThread(() =>
        Effect.map(this.accountLogic.upcoming(initialAccount, range), (list) =>
          toImmutableList(list.map((it) => toLegacyDomain(this.transactionMapper.toEntity(it)))),
        ),
      );

      // Overdue
      this.overdueIncome.value = yield* ioThread(() => this.accountLogic.calculateOverdueIncome(initialAccount, range));

      this.overdueExpenses.value = yield* ioThread(() =>
        this.accountLogic.calculateOverdueExpenses(initialAccount, range),
      );

      this.overdue.value = yield* ioThread(() =>
        Effect.map(this.accountLogic.overdue(initialAccount, range), (list) =>
          toImmutableList(list.map((it) => toLegacyDomain(this.transactionMapper.toEntity(it)))),
        ),
      );
    });
  }

  private initForCategory(categoryId: UUID, accountFilterList: readonly UUID[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const accountFilterSet: ReadonlySet<UUID> = new Set(accountFilterList);
      const initialCategory = yield* ioThread(() =>
        Effect.map(this.categoryRepository.findById(CategoryId(categoryId)), (it) => it ?? error('category not found')),
      );
      this.category.value = initialCategory;
      const range = toRange(this.period.value, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider);

      this.balance.value = yield* ioThread(() =>
        this.categoryLogic.calculateCategoryBalance(initialCategory, range, accountFilterSet),
      );

      this.income.value = yield* ioThread(() =>
        this.categoryLogic.calculateCategoryIncome(initialCategory, range, accountFilterSet),
      );

      this.expenses.value = yield* ioThread(() =>
        this.categoryLogic.calculateCategoryExpenses(initialCategory, range, accountFilterSet),
      );

      this.history.value = yield* ioThread(() =>
        Effect.map(
          this.categoryLogic.historyByCategoryAccountWithDateDividers(
            initialCategory,
            range,
            /* accountFilterSet = */ new Set(accountFilterList),
          ),
          (it) => toImmutableList(it),
        ),
      );

      // Upcoming
      // TODO: Rework Upcoming to FP
      this.upcomingIncome.value = yield* ioThread(() =>
        this.categoryLogic.calculateUpcomingIncomeByCategory(initialCategory, range),
      );

      this.upcomingExpenses.value = yield* ioThread(() =>
        this.categoryLogic.calculateUpcomingExpensesByCategory(initialCategory, range),
      );

      this.upcoming.value = yield* ioThread(() =>
        Effect.map(this.categoryLogic.upcomingByCategoryLegacy(initialCategory, range), (it) => toImmutableList(it)),
      );

      // Overdue
      // TODO: Rework Overdue to FP
      this.overdueIncome.value = yield* ioThread(() =>
        this.categoryLogic.calculateOverdueIncomeByCategory(initialCategory, range),
      );

      this.overdueExpenses.value = yield* ioThread(() =>
        this.categoryLogic.calculateOverdueExpensesByCategory(initialCategory, range),
      );

      this.overdue.value = yield* ioThread(() =>
        Effect.map(this.categoryLogic.overdueByCategoryLegacy(initialCategory, range), (it) => toImmutableList(it)),
      );
    });
  }

  private initForCategoryWithTransactions(
    categoryId: UUID,
    accountFilterList: readonly UUID[],
    transactions: readonly Transaction[],
  ): Effect.Effect<void> {
    return computationThread(() =>
      Effect.gen({ self: this }, function* () {
        this.initWithTransactions.value = true;

        const trans = transactions.filter((it) => it.type !== TransactionType.TRANSFER && it.categoryId === categoryId);

        const accountFilterSet: ReadonlySet<UUID> = new Set(accountFilterList);
        const initialCategory = yield* ioThread(() =>
          Effect.map(
            this.categoryRepository.findById(CategoryId(categoryId)),
            (it) => it ?? error('category not found'),
          ),
        );
        this.category.value = initialCategory;
        const range = toRange(
          this.period.value,
          this.ivyContext.startDayOfMonth,
          this.timeConverter,
          this.timeProvider,
        );

        const incomeTrans = transactions.filter(
          (it) => it.categoryId === categoryId && it.type === TransactionType.INCOME,
        );

        const expenseTrans = transactions.filter(
          (it) => it.categoryId === categoryId && it.type === TransactionType.EXPENSE,
        );

        this.balance.value = yield* ioThread(() =>
          this.categoryLogic.calculateCategoryBalance(
            initialCategory,
            range,
            accountFilterSet,
            /* transactions = */ trans,
          ),
        );

        this.income.value = yield* ioThread(() =>
          this.categoryLogic.calculateCategoryIncome(
            /* incomeTransaction = */ incomeTrans,
            /* accountFilterSet = */ accountFilterSet,
          ),
        );

        this.expenses.value = yield* ioThread(() =>
          this.categoryLogic.calculateCategoryExpenses(
            /* expenseTransactions = */ expenseTrans,
            /* accountFilterSet = */ accountFilterSet,
          ),
        );

        this.history.value = yield* ioThread(() =>
          Effect.map(
            this.categoryLogic.historyByCategoryAccountWithDateDividers(
              initialCategory,
              range,
              /* accountFilterSet = */ new Set(accountFilterList),
              /* transactions = */ trans,
            ),
            (it) => toImmutableList(it),
          ),
        );

        // Upcoming
        // TODO: Rework Upcoming to FP
        this.upcomingIncome.value = yield* ioThread(() =>
          this.categoryLogic.calculateUpcomingIncomeByCategory(initialCategory, range),
        );

        this.upcomingExpenses.value = yield* ioThread(() =>
          this.categoryLogic.calculateUpcomingExpensesByCategory(initialCategory, range),
        );

        this.upcoming.value = yield* ioThread(() =>
          Effect.map(this.categoryLogic.upcomingByCategoryLegacy(initialCategory, range), (it) => toImmutableList(it)),
        );

        // Overdue
        // TODO: Rework Overdue to FP
        this.overdueIncome.value = yield* ioThread(() =>
          this.categoryLogic.calculateOverdueIncomeByCategory(initialCategory, range),
        );

        this.overdueExpenses.value = yield* ioThread(() =>
          this.categoryLogic.calculateOverdueExpensesByCategory(initialCategory, range),
        );

        this.overdue.value = yield* ioThread(() =>
          Effect.map(this.categoryLogic.overdueByCategoryLegacy(initialCategory, range), (it) => toImmutableList(it)),
        );
      }),
    );
  }

  private initForUnspecifiedCategory(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const range = toRange(this.period.value, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider);

      this.balance.value = yield* ioThread(() => this.categoryLogic.calculateUnspecifiedBalance(range));

      this.income.value = yield* ioThread(() => this.categoryLogic.calculateUnspecifiedIncome(range));

      this.expenses.value = yield* ioThread(() => this.categoryLogic.calculateUnspecifiedExpenses(range));

      this.history.value = yield* ioThread(() =>
        Effect.map(this.categoryLogic.historyUnspecified(range), (it) => toImmutableList(it)),
      );

      // Upcoming
      this.upcomingIncome.value = yield* ioThread(() => this.categoryLogic.calculateUpcomingIncomeUnspecified(range));

      this.upcomingExpenses.value = yield* ioThread(() =>
        this.categoryLogic.calculateUpcomingExpensesUnspecified(range),
      );

      this.upcoming.value = yield* ioThread(() =>
        Effect.map(this.categoryLogic.upcomingUnspecifiedLegacy(range), (it) => toImmutableList(it)),
      );

      // Overdue
      this.overdueIncome.value = yield* ioThread(() => this.categoryLogic.calculateOverdueIncomeUnspecified(range));

      this.overdueExpenses.value = yield* ioThread(() => this.categoryLogic.calculateOverdueExpensesUnspecified(range));

      this.overdue.value = yield* ioThread(() =>
        Effect.map(this.categoryLogic.overdueUnspecifiedLegacy(range), (it) => toImmutableList(it)),
      );
    });
  }

  private initForAccountTransfersCategory(
    accountFilterList: readonly UUID[],
    transactions: readonly Transaction[],
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.initWithTransactions.value = true;
      const accountTransferCategory = Category({
        name: NotBlankTrimmedString.unsafe(stringRes(R.string.account_transfers)),
        color: ColorInt(RedLight.toArgb()),
        icon: IconAsset.unsafe('transfer'),
        id: CategoryId(UUID.randomUUID()),
        orderNum: 0.0,
      });
      this.category.value = accountTransferCategory;
      const accountFilterIdSet = new Set(accountFilterList);
      const trans = transactions.filter(
        (it) =>
          it.categoryId == null &&
          (accountFilterIdSet.has(it.accountId) ||
            (it.toAccountId != null && accountFilterIdSet.has(it.toAccountId))) &&
          it.type === TransactionType.TRANSFER,
      );

      const historyIncomeExpense = yield* this.calcTrnsIncomeExpenseAct.invoke(
        LegacyCalcTrnsIncomeExpenseAct.Input({
          transactions: trans,
          accounts: mapNotNull(accountFilterList, (accID) => this.accounts.value.find((it) => it.id === accID)),
          baseCurrency: this.baseCurrency.value,
        }),
      );

      this.income.value = historyIncomeExpense.transferIncome.toDouble();
      this.expenses.value = historyIncomeExpense.transferExpense.toDouble();
      this.balance.value = this.income.value - this.expenses.value;
      this.history.value = toImmutableList(
        yield* this.trnsWithDateDivsAct.invoke(
          LegacyTrnsWithDateDivsAct.Input({
            baseCurrency: this.baseCurrency.value,
            transactions: transactions,
          }),
        ),
      );
    });
  }

  private reset(): void {
    this.account.value = null;
    this.category.value = null;
  }

  private setUpcomingExpanded(expanded: boolean): void {
    this.upcomingExpanded.value = expanded;
  }

  private setOverdueExpanded(expanded: boolean): void {
    this.overdueExpanded.value = expanded;
  }

  private setPeriod(screen: TransactionsScreen, period: TimePeriod): void {
    this.start(/* screen = */ screen, /* timePeriod = */ period, /* reset = */ false);
  }

  private setSkipAllModalVisible(visible: boolean): void {
    this.skipAllModalVisible.value = visible;
  }

  private nextMonth(screen: TransactionsScreen): void {
    const month = this.period.value.month;
    const year = this.period.value.year ?? dateNowUTC().year();
    if (month != null) {
      this.start(
        /* screen = */ screen,
        /* timePeriod = */ incrementMonthPeriod(month, this.ivyContext, 1, year),
        /* reset = */ false,
      );
    }
  }

  private previousMonth(screen: TransactionsScreen): void {
    const month = this.period.value.month;
    const year = this.period.value.year ?? dateNowUTC().year();
    if (month != null) {
      this.start(
        /* screen = */ screen,
        /* timePeriod = */ incrementMonthPeriod(month, this.ivyContext, -1, year),
        /* reset = */ false,
      );
    }
  }

  private delete(screen: TransactionsScreen): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        if (screen.accountId != null) {
          yield* this.deleteAccount(nn(screen.accountId));
        } else if (screen.categoryId != null) {
          yield* this.deleteCategory(nn(screen.categoryId));
        }
      }),
    );
  }

  private deleteAccount(accountId: UUID): Effect.Effect<void> {
    return ioThread(() =>
      Effect.gen({ self: this }, function* () {
        yield* this.transactionRepository.deleteAllByAccountId(/* accountId = */ AccountId(accountId));
        yield* this.plannedPaymentRuleWriter.deletedByAccountId(/* accountId = */ accountId);
        yield* this.accountRepository.deleteById(AccountId(accountId));

        router.back();
      }),
    );
  }

  private deleteCategory(categoryId: UUID): Effect.Effect<void> {
    return ioThread(() =>
      Effect.gen({ self: this }, function* () {
        yield* this.categoryRepository.deleteById(CategoryId(categoryId));

        router.back();
      }),
    );
  }

  private setDeleteModal1Visible(del: boolean): void {
    this.deleteModal1Visible.value = del;
  }

  private setChoosePeriodModalData(data: ChoosePeriodModalData | null): void {
    this.choosePeriodModal.value = data;
  }

  private editCategory(updatedCategory: Category): void {
    this.viewModelScope.launch(
      this.categoryCreator.editCategory(updatedCategory, (it) =>
        Effect.sync(() => {
          this.category.value = it;
        }),
      ),
    );
  }

  private editAccount(screen: TransactionsScreen, account: LegacyAccount, newBalance: number): void {
    this.viewModelScope.launch(
      this.accountCreator.editAccount(account, newBalance, () =>
        Effect.sync(() => {
          this.start(/* screen = */ screen, /* timePeriod = */ this.period.value, /* reset = */ false);
        }),
      ),
    );
  }

  private payOrGet(screen: TransactionsScreen, transaction: Transaction): void {
    this.viewModelScope.launch(
      this.plannedPaymentsLogic.payOrGetLegacy(/* transaction = */ transaction, undefined, undefined, () =>
        Effect.sync(() => {
          this.start(/* screen = */ screen, undefined, /* reset = */ false);
        }),
      ),
    );
  }

  private skipTransaction(screen: TransactionsScreen, transaction: Transaction): void {
    this.viewModelScope.launch(
      this.plannedPaymentsLogic.payOrGetLegacy(
        /* transaction = */ transaction,
        undefined,
        /* skipTransaction = */ true,
        () =>
          Effect.sync(() => {
            this.start(/* screen = */ screen, undefined, /* reset = */ false);
          }),
      ),
    );
  }

  private skipTransactions(screen: TransactionsScreen, transactions: readonly Transaction[]): void {
    this.viewModelScope.launch(
      this.plannedPaymentsLogic.payOrGetLegacy(
        /* transactions = */ transactions,
        undefined,
        /* skipTransaction = */ true,
        () =>
          Effect.sync(() => {
            this.start(/* screen = */ screen, undefined, /* reset = */ false);
          }),
      ),
    );
  }

  private updateAccountDeletionState(confirmationText: string): void {
    this.accountNameConfirmation.value = selectEndTextFieldValue(confirmationText);
    this.enableDeletionButton.value =
      this.account.value?.name === confirmationText || this.category.value?.name?.value === confirmationText;
  }

  start(
    screen: TransactionsScreen,
    timePeriod: TimePeriod | null = this.ivyContext.selectedPeriod,
    reset = true,
  ): void {
    if (reset) {
      this.reset();
    }

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.period.value = timePeriod ?? this.ivyContext.selectedPeriod;

        const baseCurrencyValue = yield* this.baseCurrencyAct.invoke(undefined);
        this.baseCurrency.value = baseCurrencyValue;
        this.currency.value = this.baseCurrency.value;

        this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());
        this.accounts.value = yield* this.accountsAct.invoke(undefined);
        this.initWithTransactions.value = false;
        this.treatTransfersAsIncomeExpense.value = this.sharedPrefs.getBoolean(
          SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE,
          false,
        );

        if (screen.accountId != null) {
          yield* this.initForAccount(nn(screen.accountId));
        } else if (screen.categoryId != null && screen.transactions.length === 0) {
          yield* this.initForCategory(nn(screen.categoryId), screen.accountIdFilterList);
        }
        // unspecifiedCategory==false is explicitly checked to accommodate for a temp
        // AccountTransfers Category during Reports Screen
        else if (screen.categoryId != null && screen.transactions.length > 0 && screen.unspecifiedCategory === false) {
          yield* this.initForCategoryWithTransactions(
            nn(screen.categoryId),
            screen.accountIdFilterList,
            screen.transactions,
          );
        } else if (screen.unspecifiedCategory === true && screen.transactions.length > 0) {
          yield* this.initForAccountTransfersCategory(screen.accountIdFilterList, screen.transactions);
        } else if (screen.unspecifiedCategory === true) {
          yield* this.initForUnspecifiedCategory();
        } else {
          error('no id provided');
        }
      }),
    );
  }
}
