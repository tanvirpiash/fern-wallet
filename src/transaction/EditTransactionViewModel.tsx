import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as Result from 'effect/Result';
import { router } from 'expo-router';
import { Context } from '@ivy/android/content/Context';
import { refreshWidget } from '@ivy/base/legacy/GlobalUtils';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { Toaster } from '@ivy/base/Toaster';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { LoanDao } from '@ivy/data/db/dao/read/LoanDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { CategoryId, type Category } from '@ivy/data/model/Category';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import { TransactionId } from '@ivy/data/model/Transaction';
import { AssociationId } from '@ivy/data/model/primitive/AssociationId';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TagMapper } from '@ivy/data/repository/mapper/TagMapper';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { Features } from '@ivy/domain/features/Features';
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import {
  first,
  persistentListOf,
  persistentSetOf,
  sortedBy,
  toImmutableList,
  toImmutableSet,
  type ImmutableList,
  type ImmutableSet,
} from '@ivy/kotlin/collections';
import { tryCatch, type Job } from '@ivy/kotlin/coroutines';
import { kEquals } from '@ivy/kotlin/equals';
import { error, nn, Unit } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { EditTransactionDisplayLoan } from '@ivy/legacy/data/EditTransactionDisplayLoan';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { computationThread, ioThread, uiThread } from '@ivy/legacy/utils/MVVMExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { resetTo } from '@ivy/navigation/routing';
import type { EditTransactionScreen } from '@ivy/navigation/Screens';
import { Routes } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { AccountByIdAct } from '@ivy/wallet/domain/action/account/AccountByIdAct';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { TrnByIdAct } from '@ivy/wallet/domain/action/transaction/TrnByIdAct';
import { CustomExchangeRateState } from '@ivy/wallet/domain/data/CustomExchangeRateState';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { ExchangeRatesLogic } from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { SmartTitleSuggestionsLogic } from '@ivy/wallet/domain/deprecated/logic/SmartTitleSuggestionsLogic';
import { WalletBalanceWidgetReceiver } from '@ivy/widget/balance/WalletBalanceWidget';
import { EditTransactionViewEvent, EditTransactionViewState } from './EditTransactionViewEvent';

/**
 * @Stable @HiltViewModel
 *
 * NOTE(port): Kotlin has both a `loadedTransaction` property and a `loadedTransaction()` function; TS can't, so
 * the property is `_loadedTransaction`. `lateinit var baseUserCurrency` is a getter over a nullable field that
 * throws like Kotlin when read before assignment.
 */
export class EditTransactionViewModel extends ComposeViewModel<EditTransactionViewState, EditTransactionViewEvent> {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone; navigation
  // goes through `router`.
  static readonly make = viewModelFactory(
    () =>
      [
        Context,
        Toaster,
        LoanDao,
        SettingsDao,
        SharedPrefs,
        ExchangeRatesLogic,
        CategoryCreator,
        AccountCreator,
        PlannedPaymentsLogic,
        SmartTitleSuggestionsLogic,
        LoanTransactionsLogic,
        AccountsAct,
        CategoryRepository,
        TrnByIdAct,
        AccountByIdAct,
        TransactionRepository,
        TransactionMapper,
        TagRepository,
        TagMapper,
        Features,
        TimeConverter,
        TimeProvider,
        DateTimePicker,
      ] as const,
    (
      context,
      toaster,
      loanDao,
      settingsDao,
      sharedPrefs,
      exchangeRatesLogic,
      categoryCreator,
      accountCreator,
      plannedPaymentsLogic,
      smartTitleSuggestionsLogic,
      loanTransactionsLogic,
      accountsAct,
      categoryRepository,
      trnByIdAct,
      accountByIdAct,
      transactionRepo,
      transactionMapper,
      tagRepository,
      tagMapper,
      features,
      timeConverter,
      timeProvider,
      dateTimePicker,
    ) =>
      new EditTransactionViewModel(
        context,
        toaster,
        loanDao,
        settingsDao,
        sharedPrefs,
        exchangeRatesLogic,
        categoryCreator,
        accountCreator,
        plannedPaymentsLogic,
        smartTitleSuggestionsLogic,
        loanTransactionsLogic,
        accountsAct,
        categoryRepository,
        trnByIdAct,
        accountByIdAct,
        transactionRepo,
        transactionMapper,
        tagRepository,
        tagMapper,
        features,
        timeConverter,
        timeProvider,
        dateTimePicker,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    Context,
    Toaster,
    LoanDao,
    SettingsDao,
    SharedPrefs,
    ExchangeRatesLogic,
    CategoryCreator,
    AccountCreator,
    PlannedPaymentsLogic,
    SmartTitleSuggestionsLogic,
    LoanTransactionsLogic,
    AccountsAct,
    CategoryRepository,
    TrnByIdAct,
    AccountByIdAct,
    TransactionRepository,
    TransactionMapper,
    TagRepository,
    TagMapper,
    Features,
    TimeConverter,
    TimeProvider,
    DateTimePicker,
  ]);

  constructor(
    // @ApplicationContext
    private readonly context: Context,
    private readonly toaster: Toaster,
    private readonly loanDao: LoanDao,
    private readonly settingsDao: SettingsDao,
    private readonly sharedPrefs: SharedPrefs,
    private readonly exchangeRatesLogic: ExchangeRatesLogic,
    private readonly categoryCreator: CategoryCreator,
    private readonly accountCreator: AccountCreator,
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly smartTitleSuggestionsLogic: SmartTitleSuggestionsLogic,
    private readonly loanTransactionsLogic: LoanTransactionsLogic,
    private readonly accountsAct: AccountsAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly trnByIdAct: TrnByIdAct,
    private readonly accountByIdAct: AccountByIdAct,
    private readonly transactionRepo: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly tagRepository: TagRepository,
    private readonly tagMapper: TagMapper,
    private readonly features: Features,
    private readonly timeConverter: TimeConverter,
    private readonly timeProvider: TimeProvider,
    private readonly dateTimePicker: DateTimePicker,
  ) {
    super();
  }

  private readonly transactionType = mutableStateOf(TransactionType.EXPENSE);
  private readonly initialTitle = mutableStateOf<string | null>(null);
  private readonly titleSuggestions = mutableStateOf<ImmutableSet<string>>(persistentSetOf<string>());
  private readonly currency = mutableStateOf('');
  private readonly description = mutableStateOf<string | null>(null);
  private readonly dateTime = mutableStateOf<Instant | null>(null);
  private readonly dueDate = mutableStateOf<Instant | null>(null);
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly tags = mutableStateOf<ImmutableList<Tag>>(persistentListOf());
  private readonly transactionAssociatedTags = mutableStateOf<ImmutableList<TagId>>(persistentListOf());
  private readonly account = mutableStateOf<Account | null>(null);
  private readonly toAccount = mutableStateOf<Account | null>(null);
  private readonly category = mutableStateOf<Category | null>(null);
  private readonly amount = mutableDoubleStateOf(0.0);
  private readonly hasChanges = mutableStateOf(false);
  private readonly displayLoanHelper = mutableStateOf(EditTransactionDisplayLoan());

  private paidHistory: Instant | null = null;

  // This is used to when the transaction is associated with a loan/loan record,
  // used to indicate the background updating of loan/loanRecord data
  private readonly backgroundProcessingStarted = mutableStateOf(false);

  private readonly customExchangeRateState = mutableStateOf(CustomExchangeRateState());

  private _loadedTransaction: Transaction | null = null;
  private editMode = false;

  // Used for optimising in updating all loan/loanRecords
  private accountsChanged = false;

  private title: string | null = null;
  private _baseUserCurrency: string | null = null;
  private get baseUserCurrency(): string {
    return (
      this._baseUserCurrency ??
      error('UninitializedPropertyAccessException: lateinit property baseUserCurrency has not been initialized')
    );
  }
  private set baseUserCurrency(value: string) {
    this._baseUserCurrency = value;
  }
  private tagSearchJob: Job | null = null;
  private readonly tagSearchDebounceTimeInMills: number = 500;

  start(screen: EditTransactionScreen): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.editMode = screen.initialTransactionId != null;

        this.baseUserCurrency = yield* this.baseCurrency();

        const tagList = yield* Effect.forkChild(this.getAllTags());

        const getAccounts = yield* this.accountsAct.invoke(Unit);
        if (getAccounts.length === 0) {
          this.closeScreen();
          return;
        }
        this.accounts.value = getAccounts;

        this.categories.value = yield* this.sortCategories();

        this.reset();

        const initialTransactionId = screen.initialTransactionId;
        this._loadedTransaction =
          (initialTransactionId != null ? yield* this.trnByIdAct.invoke(initialTransactionId) : null) ??
          Transaction({
            accountId: yield* this.defaultAccountId(screen, getAccounts),
            categoryId: screen.categoryId,
            type: screen.type,
            amount: BigDecimal.ZERO,
            toAmount: BigDecimal.ZERO,
          });

        this.tags.value = yield* Fiber.join(tagList);
        this.transactionAssociatedTags.value = toImmutableList(
          (yield* this.tagRepository.findByAssociatedId(AssociationId(this.loadedTransaction().id))).map((it) => it.id),
        );
        yield* this.display(nn(this._loadedTransaction));
      }),
    );
  }

  /** @Composable — a hook: call it during render. */
  override uiState(): EditTransactionViewState {
    return EditTransactionViewState({
      transactionType: this.getTransactionType(),
      initialTitle: this.getInitialTitle(),
      titleSuggestions: this.getTitleSuggestions(),
      currency: this.getCurrency(),
      description: this.getDescription(),
      dateTime: this.getDateTime(),
      dueDate: this.getDueDate(),
      accounts: this.getAccounts(),
      categories: this.getCategories(),
      account: this.getAccount(),
      toAccount: this.getToAccount(),
      category: this.getCategory(),
      amount: this.getAmount(),
      hasChanges: this.getHasChanges(),
      displayLoanHelper: this.getDisplayLoanHelper(),
      backgroundProcessingStarted: this.getBackgroundProcessingStarted(),
      customExchangeRateState: this.getCustomExchangeRateState(),
      tags: this.getTags(),
      transactionAssociatedTags: this.getTransactionAssociatedTags(),
    });
  }

  /** @Composable */
  private getTransactionType(): TransactionType {
    return this.transactionType.value;
  }

  /** @Composable */
  private getInitialTitle(): string | null {
    return this.initialTitle.value;
  }

  /** @Composable */
  private getTitleSuggestions(): ImmutableSet<string> {
    if (this.features.showTitleSuggestions.asEnabledState()) {
      return this.titleSuggestions.value;
    } else {
      return persistentSetOf();
    }
  }

  /** @Composable */
  private getCurrency(): string {
    return this.currency.value;
  }

  /** @Composable */
  private getDescription(): string | null {
    return this.description.value;
  }

  /** @Composable */
  private getDateTime(): Instant | null {
    return this.dateTime.value;
  }

  /** @Composable */
  private getDueDate(): Instant | null {
    return this.dueDate.value;
  }

  /** @Composable */
  private getAccounts(): ImmutableList<Account> {
    return this.accounts.value;
  }

  /** @Composable */
  private getCategories(): ImmutableList<Category> {
    return this.categories.value;
  }

  /** @Composable */
  private getAccount(): Account | null {
    return this.account.value;
  }

  /** @Composable */
  private getToAccount(): Account | null {
    return this.toAccount.value;
  }

  /** @Composable */
  private getCategory(): Category | null {
    return this.category.value;
  }

  /** @Composable */
  private getAmount(): number {
    return this.amount.value;
  }

  /** @Composable */
  private getHasChanges(): boolean {
    return this.hasChanges.value;
  }

  /**
   * NOTE(port): Kotlin overloads `@Composable getDisplayLoanHelper()` (state read) and
   * `suspend getDisplayLoanHelper(trans)` (loan lookup); dispatched on the argument.
   */
  private getDisplayLoanHelper(): EditTransactionDisplayLoan;
  private getDisplayLoanHelper(trans: Transaction): Effect.Effect<EditTransactionDisplayLoan>;
  private getDisplayLoanHelper(
    trans?: Transaction,
  ): EditTransactionDisplayLoan | Effect.Effect<EditTransactionDisplayLoan> {
    if (trans === undefined) {
      return this.displayLoanHelper.value;
    }
    return Effect.gen({ self: this }, function* () {
      if (trans.loanId == null) {
        return EditTransactionDisplayLoan();
      }

      const loan = yield* ioThread(() => this.loanDao.findById(nn(trans.loanId)));
      if (loan == null) return EditTransactionDisplayLoan();
      const isLoanRecord = trans.loanRecordId != null;

      const loanWarningDescription = isLoanRecord
        ? this.context.getString(R.string.note_transaction_associated_with_loan_record_of_loan, loan.name)
        : this.context.getString(
            R.string.note_you_are_trying_to_change_the_account_associated_with_the_loan,
            loan.name,
          );

      const loanCaption = isLoanRecord
        ? this.context.getString(R.string.this_transaction_is_associated_with_loan_record, loan.name)
        : this.context.getString(R.string.this_transaction_is_associated_with_loan, loan.name);

      return EditTransactionDisplayLoan({
        isLoan: true,
        isLoanRecord: isLoanRecord,
        loanCaption: loanCaption,
        loanWarningDescription: loanWarningDescription,
      });
    });
  }

  /** @Composable */
  private getBackgroundProcessingStarted(): boolean {
    return this.backgroundProcessingStarted.value;
  }

  /** @Composable */
  private getCustomExchangeRateState(): CustomExchangeRateState {
    return this.customExchangeRateState.value;
  }

  /** @Composable */
  private getTags(): ImmutableList<Tag> {
    return this.tags.value;
  }

  /** @Composable */
  private getTransactionAssociatedTags(): ImmutableList<TagId> {
    return this.transactionAssociatedTags.value;
  }

  override onEvent(event: EditTransactionViewEvent): void {
    switch (event._tag) {
      case 'CreateAccount':
        this.createAccount(event.data);
        break;
      case 'CreateCategory':
        this.createCategory(event.data);
        break;
      case 'Delete':
        this.delete();
        break;
      case 'Duplicate':
        this.duplicate();
        break;
      case 'EditCategory':
        this.editCategory(event.updatedCategory);
        break;
      case 'OnAccountChanged':
        this.onAccountChanged(event.newAccount);
        break;
      case 'OnAmountChanged':
        this.onAmountChanged(event.newAmount);
        break;
      case 'OnCategoryChanged':
        this.onCategoryChanged(event.newCategory);
        break;
      case 'OnDescriptionChanged':
        this.onDescriptionChanged(event.newDescription);
        break;

      case 'OnDueDateChanged':
        this.onDueDateChanged(event.newDueDate);
        break;
      case 'OnPayPlannedPayment':
        this.onPayPlannedPayment();
        break;
      case 'OnChangeDate':
        this.handleChangeDate();
        break;
      case 'OnChangeTime':
        this.handleChangeTime();
        break;
      case 'OnSetTransactionType':
        this.onSetTransactionType(event.newTransactionType);
        break;

      case 'OnTitleChanged':
        this.onTitleChanged(event.newTitle);
        break;
      case 'OnToAccountChanged':
        this.onToAccountChanged(event.newAccount);
        break;
      case 'Save':
        this.save(event.closeScreen);
        break;
      case 'SetHasChanges':
        this.setHasChanges(event.hasChangesValue);
        break;
      case 'UpdateExchangeRate':
        this.updateExchangeRate(event.exRate);
        break;
      // is EditTransactionViewEvent.TagEvent
      case 'SaveTag':
      case 'OnTagSelect':
      case 'OnTagDeSelect':
      case 'OnTagDelete':
      case 'OnTagSearch':
      case 'OnTagEdit':
        this.handleTagEvent(event);
        break;
    }
  }

  private handleTagEvent(event: EditTransactionViewEvent.TagEvent): void {
    switch (event._tag) {
      case 'SaveTag':
        this.onTagSaved(event.name);
        break;
      case 'OnTagSelect':
        this.associateTagToTransaction(event.selectedTag);
        break;
      case 'OnTagDeSelect':
        this.removeTagAssociation(event.selectedTag);
        break;
      case 'OnTagSearch':
        this.searchTag(event.query);
        break;
      case 'OnTagDelete':
        this.deleteTag(event.selectedTag);
        break;
      case 'OnTagEdit':
        this.updateTagInformation(event.newTag);
        break;
    }
  }

  private defaultAccountId(screen: EditTransactionScreen, accounts: readonly Account[]): Effect.Effect<UUID> {
    return Effect.gen({ self: this }, function* () {
      if (screen.accountId != null) {
        return nn(screen.accountId);
      }

      const lastSelectedIdString = this.sharedPrefs.getString(SharedPrefs.LAST_SELECTED_ACCOUNT_ID, null);
      const lastSelectedId = lastSelectedIdString != null ? UUID.fromString(lastSelectedIdString) : null;
      if (
        lastSelectedId != null &&
        (yield* ioThread(() => Effect.sync(() => accounts.find((it) => it.id === lastSelectedId) ?? null))) != null
      ) {
        // use last selected account
        return lastSelectedId;
      }

      return first(accounts).id;
    });
  }

  private display(transaction: Transaction): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.title = transaction.title;

      this.transactionType.value = transaction.type;
      this.initialTitle.value = transaction.title;
      this.dateTime.value = transaction.dateTime;
      this.description.value = transaction.description;
      this.dueDate.value = transaction.dueDate;
      this.paidHistory = transaction.paidFor;
      const selectedAccount = nn(yield* this.accountByIdAct.invoke(transaction.accountId));
      this.account.value = selectedAccount;
      const toAccountId = transaction.toAccountId;
      this.toAccount.value = toAccountId != null ? yield* this.accountByIdAct.invoke(toAccountId) : null;
      const categoryId = transaction.categoryId;
      this.category.value = categoryId != null ? yield* this.categoryRepository.findById(CategoryId(categoryId)) : null;
      this.amount.value = transaction.amount.toDouble();

      yield* this.updateCurrency(selectedAccount);

      if (transaction.toAccountId == null) {
        this.customExchangeRateState.value = CustomExchangeRateState();
      } else {
        const exchangeRate = transaction.toAmount.div(transaction.amount);
        const toAccountCurrency =
          this.accounts.value.find((acc) => acc.id === transaction.toAccountId)?.currency ?? null;
        this.customExchangeRateState.value = CustomExchangeRateState({
          showCard: toAccountCurrency !== (this.account.value?.currency ?? null),
          exchangeRate: exchangeRate.toDouble(),
          convertedAmount: transaction.toAmount.toDouble(),
          toCurrencyCode: toAccountCurrency,
          fromCurrencyCode: this.currency.value,
        });
      }

      this.displayLoanHelper.value = yield* this.getDisplayLoanHelper(transaction);
    });
  }

  private onAmountChanged(newAmount: number): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this._loadedTransaction = {
          ...this.loadedTransaction(),
          amount: toBigDecimal(newAmount),
        };
        this.amount.value = newAmount;
        yield* this.updateCustomExchangeRateState({ amt: newAmount });

        this.saveIfEditMode();
      }),
    );
  }

  private onTitleChanged(newTitle: string | null): void {
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      title: newTitle,
    };
    this.title = newTitle;

    this.saveIfEditMode();

    this.updateTitleSuggestions(newTitle);
  }

  private onDescriptionChanged(newDescription: string | null): void {
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      description: newDescription,
    };
    this.description.value = newDescription;

    this.saveIfEditMode();
  }

  private onAccountChanged(newAccount: Account): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this._loadedTransaction = {
          ...this.loadedTransaction(),
          accountId: newAccount.id,
        };
        this.account.value = newAccount;

        yield* this.updateCustomExchangeRateState({ fromAccount: newAccount });

        this.viewModelScope.launch(this.updateCurrency(newAccount));

        this.accountsChanged = true;

        // update last selected account
        this.sharedPrefs.putString(SharedPrefs.LAST_SELECTED_ACCOUNT_ID, newAccount.id.toString());

        this.saveIfEditMode();

        this.updateTitleSuggestions();
      }),
    );
  }

  private updateCurrency(account: Account): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.currency.value = account.currency ?? (yield* this.baseCurrency());
    });
  }

  private onToAccountChanged(newAccount: Account): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this._loadedTransaction = {
          ...this.loadedTransaction(),
          toAccountId: newAccount.id,
        };
        this.toAccount.value = newAccount;
        yield* this.updateCustomExchangeRateState({ toAccountValue: newAccount });

        this.saveIfEditMode();
      }),
    );
  }

  private onDueDateChanged(newDueDate: LocalDateTime | null): void {
    const newDueDateUtc = newDueDate != null ? this.timeConverter.toUTC(newDueDate) : null;
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      dueDate: newDueDateUtc,
    };
    this.dueDate.value = newDueDateUtc;

    this.saveIfEditMode();
  }

  private handleChangeDate(): void {
    this.dateTimePicker.pickDate(this._loadedTransaction?.dateTime ?? null, (localDate) => {
      const dateTime = this.loadedTransaction().dateTime;
      const localTime =
        (dateTime != null ? this.timeConverter.toLocalTime(dateTime) : null) ?? this.timeProvider.localTimeNow();
      this._loadedTransaction = {
        ...this.loadedTransaction(),
        date: localDate,
      };
      this.updateDateTime(localDate.atTime(localTime));
    });
  }

  private handleChangeTime(): void {
    const initialDateTime = this._loadedTransaction?.dateTime ?? null;
    this.dateTimePicker.pickTime(
      initialDateTime != null ? this.timeConverter.toLocalDateTime(initialDateTime).toLocalTime() : null,
      (localTime) => {
        const dateTime = this.loadedTransaction().dateTime;
        const localDate =
          (dateTime != null ? this.timeConverter.toLocalDate(dateTime) : null) ?? this.timeProvider.localDateNow();
        this._loadedTransaction = {
          ...this.loadedTransaction(),
          time: localTime,
        };
        this.updateDateTime(localDate.atTime(localTime));
      },
    );
  }

  private updateDateTime(newDateTime: LocalDateTime): void {
    const newDateTimeUtc = this.timeConverter.toUTC(newDateTime);
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      dateTime: newDateTimeUtc,
    };
    this.dateTime.value = newDateTimeUtc;

    this.saveIfEditMode();
  }

  private onSetTransactionType(newTransactionType: TransactionType): void {
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      type: newTransactionType,
    };
    this.transactionType.value = newTransactionType;
    this.saveIfEditMode();
  }

  private onPayPlannedPayment(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.plannedPaymentsLogic.payOrGetLegacy(
          this.loadedTransaction(),
          false, // syncTransaction
          undefined, // skipTransaction (default)
          (paidTransaction) =>
            Effect.sync(() => {
              this._loadedTransaction = paidTransaction;
              this.paidHistory = paidTransaction.paidFor;
              this.dueDate.value = paidTransaction.dueDate;
              this.dateTime.value = paidTransaction.dateTime;

              this.saveIfEditMode(true);
            }),
        );
      }),
    );
  }

  private delete(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const loaded = this._loadedTransaction;
            if (loaded != null) {
              yield* this.transactionRepo.deleteById(TransactionId(loaded.id));
            }
            this.closeScreen();
          }),
        );
      }),
    );
  }

  private duplicate(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const id = UUID.randomUUID();
            const domain = yield* toDomain(
              {
                ...this.loadedTransaction(),
                id: id,
                dateTime: this.timeProvider.utcNow(),
              },
              this.transactionMapper,
            );
            if (domain != null) {
              yield* this.transactionRepo.save(domain);
            }

            for (const it of yield* this.tagRepository.findByIds(this.transactionAssociatedTags.value)) {
              this.associateTagToTransaction(it, id);
            }

            refreshWidget(WalletBalanceWidgetReceiver);
          }),
        );

        this.closeScreen();
      }),
    );
  }

  private createCategory(data: CreateCategoryData): void {
    this.viewModelScope.launch(
      this.categoryCreator.createCategory(data, (it) =>
        Effect.gen({ self: this }, function* () {
          this.categories.value = yield* this.sortCategories();

          // Select the newly created category
          this.onCategoryChanged(it);
        }),
      ),
    );
  }

  private onCategoryChanged(newCategory: Category | null): void {
    this._loadedTransaction = {
      ...this.loadedTransaction(),
      categoryId: newCategory?.id.value ?? null,
    };
    this.category.value = newCategory;

    this.saveIfEditMode();

    this.updateTitleSuggestions();
  }

  private updateTitleSuggestions(title: string | null = this.loadedTransaction().title): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.titleSuggestions.value = toImmutableSet(
          yield* ioThread(() =>
            this.smartTitleSuggestionsLogic.suggest(
              title,
              this.category.value?.id.value ?? null,
              this.account.value?.id ?? null,
            ),
          ),
        );
      }),
    );
  }

  private editCategory(updatedCategory: Category): void {
    this.viewModelScope.launch(
      this.categoryCreator.editCategory(updatedCategory, () =>
        Effect.gen({ self: this }, function* () {
          this.categories.value = yield* this.sortCategories();
        }),
      ),
    );
  }

  private createAccount(data: CreateAccountData): void {
    this.viewModelScope.launch(
      this.accountCreator.createAccount(data, () =>
        Effect.gen({ self: this }, function* () {
          this.accounts.value = yield* this.accountsAct.invoke(Unit);
        }),
      ),
    );
  }

  private save(closeScreen: boolean = true): void {
    if (!this.validTransaction()) {
      return;
    }

    this.viewModelScope.launch(this.saveInternal(closeScreen));
  }

  private saveInternal(closeScreen: boolean): Effect.Effect<void> {
    return tryCatch(
      Effect.gen({ self: this }, function* () {
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const amount = toBigDecimal(this.amount.value);

            const convertedAmount = this.customExchangeRateState.value.convertedAmount;
            this._loadedTransaction = {
              ...this.loadedTransaction(),
              accountId: this.account.value?.id ?? error('no accountId'),
              toAccountId: this.toAccount.value?.id ?? null,
              toAmount: (convertedAmount != null ? toBigDecimal(convertedAmount) : null) ?? amount,
              title: this.title?.trim() ?? null,
              description: this.description.value?.trim() ?? null,
              amount: amount,
              type: this.transactionType.value,
              dueDate: this.dueDate.value,
              paidFor: this.paidHistory,
              dateTime:
                this.loadedTransaction().dateTime == null && this.dueDate.value == null
                  ? this.timeProvider.utcNow()
                  : this.loadedTransaction().dateTime,
              categoryId: this.category.value?.id.value ?? null,
              isSynced: false,
            };

            if (this._loadedTransaction?.loanId != null) {
              yield* this.loanTransactionsLogic.updateAssociatedLoanData(
                { ...nn(this._loadedTransaction) },
                () =>
                  Effect.sync(() => {
                    this.backgroundProcessingStarted.value = true;
                  }),
                () =>
                  Effect.sync(() => {
                    this.backgroundProcessingStarted.value = false;
                  }),
                this.accountsChanged,
              );

              // Reset Counter
              this.accountsChanged = false;
            }

            const domain = yield* toDomain(this.loadedTransaction(), this.transactionMapper);
            if (domain != null) {
              yield* this.transactionRepo.save(domain);
            }

            refreshWidget(WalletBalanceWidgetReceiver);
          }),
        );

        if (closeScreen) {
          this.closeScreen();
        }
      }),
      (e) => {
        console.error(e); // e.printStackTrace()
      },
    );
  }

  /** @JvmName("setHasChangesMethod") */
  private setHasChanges(hasChangesValue: boolean): void {
    this.hasChanges.value = hasChangesValue;
  }

  // NOTE(port): unused in Kotlin too.
  private transferToAmount(amount: number): Effect.Effect<number | null> {
    return Effect.gen({ self: this }, function* () {
      if (this.transactionType.value !== TransactionType.TRANSFER) return null;
      const toCurrency = this.toAccount.value?.currency ?? (yield* this.baseCurrency());
      const fromCurrency = this.account.value?.currency ?? (yield* this.baseCurrency());

      return yield* this.exchangeRatesLogic.convertAmount(yield* this.baseCurrency(), amount, fromCurrency, toCurrency);
    });
  }

  private baseCurrency(): Effect.Effect<string> {
    return ioThread(() => Effect.map(this.settingsDao.findFirst(), (it) => it.currency));
  }

  private closeScreen(): void {
    if (!router.canGoBack()) {
      resetTo(Routes.main);
    } else {
      router.back();
    }
  }

  // Comment for push
  private validTransaction(): boolean {
    if (this.hasChosenSameSourceAndDestinationAccountToTransfer()) {
      this.viewModelScope.launch(this.toaster.show(R.string.msg_source_account_destination_account_same_for_transfer));
      return false;
    }
    if (this.hasNotChosenAccountToTransfer()) {
      this.viewModelScope.launch(this.toaster.show(R.string.msg_select_account_to_transfer));
      return false;
    }

    if (this.amount.value === 0.0) {
      return false;
    }

    return true;
  }

  private hasNotChosenAccountToTransfer(): boolean {
    return this.transactionType.value === TransactionType.TRANSFER && this.toAccount.value == null;
  }

  private hasChosenSameSourceAndDestinationAccountToTransfer(): boolean {
    return this.transactionType.value === TransactionType.TRANSFER && kEquals(this.toAccount.value, this.account.value);
  }

  private reset(): void {
    this._loadedTransaction = null;

    this.initialTitle.value = null;
    this.description.value = null;
    this.dueDate.value = null;
    this.category.value = null;
    this.hasChanges.value = false;
  }

  private loadedTransaction(): Transaction {
    return this._loadedTransaction ?? error('Loaded transaction is null');
  }

  private updateExchangeRate(exRate: number | null): void {
    this.viewModelScope.launch(this.updateCustomExchangeRateState({ exchangeRate: exRate, resetRate: exRate == null }));
  }

  /** NOTE(port): Kotlin named/default parameters -> one options object. */
  private updateCustomExchangeRateState({
    toAccountValue = null,
    fromAccount = null,
    amt = null,
    exchangeRate = null,
    resetRate = false,
  }: {
    toAccountValue?: Account | null;
    fromAccount?: Account | null;
    amt?: number | null;
    exchangeRate?: number | null;
    resetRate?: boolean;
  } = {}): Effect.Effect<void> {
    return computationThread(() =>
      Effect.gen({ self: this }, function* () {
        const toAcc = toAccountValue ?? this.toAccount.value;
        const fromAcc = fromAccount ?? this.account.value;

        const toAccCurrencyCode = toAcc?.currency ?? this.baseUserCurrency;
        const fromAccCurrencyCode = fromAcc?.currency ?? this.baseUserCurrency;

        if (toAcc == null || fromAcc == null || toAccCurrencyCode === fromAccCurrencyCode) {
          this.customExchangeRateState.value = CustomExchangeRateState();
          return;
        }

        const exRate =
          exchangeRate ??
          (this.isCustomExchangeRateCurrencyCodeMatchingWithSourceAndDestinationAccountCurrencyCode(
            toAccCurrencyCode,
            fromAccCurrencyCode,
          ) && !resetRate
            ? this.customExchangeRateState.value.exchangeRate
            : yield* this.exchangeRatesLogic.convertAmount(
                this.baseUserCurrency,
                1.0,
                fromAccCurrencyCode,
                toAccCurrencyCode,
              ));

        const amount = amt ?? this.amount.value;

        const customTransferExchangeRateState = CustomExchangeRateState({
          showCard: true,
          toCurrencyCode: toAccCurrencyCode,
          fromCurrencyCode: fromAccCurrencyCode,
          exchangeRate: exRate,
          convertedAmount: exRate * amount,
        });

        this.customExchangeRateState.value = customTransferExchangeRateState;
        yield* uiThread(() =>
          Effect.sync(() => {
            this.saveIfEditMode();
          }),
        );
      }),
    );
  }

  private isCustomExchangeRateCurrencyCodeMatchingWithSourceAndDestinationAccountCurrencyCode(
    toAccCurrencyCode: string,
    fromAccCurrencyCode: string,
  ): boolean {
    return (
      this.customExchangeRateState.value.showCard &&
      toAccCurrencyCode === this.customExchangeRateState.value.toCurrencyCode &&
      fromAccCurrencyCode === this.customExchangeRateState.value.fromCurrencyCode
    );
  }

  private saveIfEditMode(closeScreen: boolean = false): void {
    if (this.editMode) {
      this.hasChanges.value = true;

      this.save(closeScreen);
    }
  }

  private getAllTags(): Effect.Effect<ImmutableList<Tag>> {
    return Effect.map(this.tagRepository.findAll(), (it) => toImmutableList(it));
  }

  private onTagSaved(name: string): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const result = NotBlankTrimmedString.from(toLowerCaseLocal(name));
        if (Result.isSuccess(result)) {
          const tag = this.tagMapper.createNewTag(undefined, result.success);
          yield* this.tagRepository.save(tag);
          this.tags.value = yield* this.getAllTags();
        }

        this.saveIfEditMode();
      }),
    );
  }

  /**
   * NOTE(port): Kotlin overloads `associateTagToTransaction(selectedTag)` (the loaded transaction) and
   * `associateTagToTransaction(selectedTag, id)`; dispatched on `id`.
   */
  private associateTagToTransaction(selectedTag: Tag, id?: UUID): void {
    if (id === undefined) {
      this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          const associatedId = AssociationId(this.loadedTransaction().id);
          yield* this.tagRepository.associateTagToEntity(associatedId, selectedTag.id);
          this.transactionAssociatedTags.value = toImmutableList(
            (yield* this.tagRepository.findByAssociatedId(associatedId)).map((it) => it.id),
          );
        }),
      );
    } else {
      this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          const associatedId = AssociationId(id);
          yield* this.tagRepository.associateTagToEntity(associatedId, selectedTag.id);
          this.transactionAssociatedTags.value = toImmutableList(
            (yield* this.tagRepository.findByAssociatedId(associatedId)).map((it) => it.id),
          );
        }),
      );
    }
  }

  private removeTagAssociation(selectedTag: Tag): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const associatedId = AssociationId(this.loadedTransaction().id);
        yield* this.tagRepository.removeTagAssociation(associatedId, selectedTag.id);
        this.transactionAssociatedTags.value = toImmutableList(
          (yield* this.tagRepository.findByAssociatedId(associatedId)).map((it) => it.id),
        );
      }),
    );
  }

  private searchTag(query: string): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        if (this.tagSearchJob != null) yield* this.tagSearchJob.cancelAndJoin();
        yield* Effect.sleep(`${this.tagSearchDebounceTimeInMills} millis`); // Debounce effect
        // NOTE(port): Kotlin launches a child of this coroutine; here it's launched in `viewModelScope` directly
        // (the parent finishes right after, so cancellation behaves the same).
        this.tagSearchJob = this.viewModelScope.launch(
          Effect.gen({ self: this }, function* () {
            const result = NotBlankTrimmedString.from(toLowerCaseLocal(query));
            if (Result.isSuccess(result)) {
              this.tags.value = toImmutableList(yield* this.tagRepository.findByText(result.success.value));
            } else {
              this.tags.value = toImmutableList(yield* this.tagRepository.findAll());
            }
          }),
        );
      }),
    );
  }

  private deleteTag(selectedTag: Tag): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.tagRepository.deleteById(selectedTag.id);
        this.tags.value = toImmutableList(yield* this.tagRepository.findAll());
      }),
    );
  }

  private updateTagInformation(newTag: Tag): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.tagRepository.save(newTag);
        this.tags.value = toImmutableList(yield* this.tagRepository.findAll());
      }),
    );
  }

  private sortCategories(): Effect.Effect<ImmutableList<Category>> {
    return Effect.gen({ self: this }, function* () {
      const categories = yield* this.categoryRepository.findAll();
      if (yield* this.shouldSortCategoriesAscending()) {
        return toImmutableList(sortedBy(categories, (it) => it.name.value));
      } else {
        return toImmutableList(categories);
      }
    });
  }

  private shouldSortCategoriesAscending(): Effect.Effect<boolean> {
    return this.features.sortCategoriesAscending.isEnabled(this.context);
  }
}
