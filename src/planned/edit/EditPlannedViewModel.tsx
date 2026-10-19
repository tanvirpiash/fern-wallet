import * as Effect from 'effect/Effect';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { PlannedPaymentRuleDao } from '@ivy/data/db/dao/read/PlannedPaymentRuleDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { WritePlannedPaymentRuleDao } from '@ivy/data/db/dao/write/WritePlannedPaymentRuleDao';
import { type Category, CategoryId } from '@ivy/data/model/Category';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import type { LocalDateTime } from '@ivy/java/time';
import { first, type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { error, nn } from '@ivy/kotlin/Kotlin';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { PlannedPaymentRule, toEntity } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/PlannedPaymentRuleExt';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import type { EditPlannedScreen } from '@ivy/navigation/Screens';
import { Navigation } from '@ivy/navigation/Navigation';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PlannedPaymentsGenerator } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsGenerator';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { RecurringRuleModalData } from '@ivy/wallet/ui/theme/modal/RecurringRuleModal';
import type { AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import type { EditPlannedScreenEvent } from './EditPlannedScreenEvent';
import { EditPlannedScreenState } from './EditPlannedScreenState';

/** @Stable @HiltViewModel */
export class EditPlannedViewModel extends ComposeViewModel<EditPlannedScreenState, EditPlannedScreenEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        AccountDao,
        CategoryRepository,
        SettingsDao,
        Navigation,
        PlannedPaymentRuleDao,
        PlannedPaymentsGenerator,
        CategoryCreator,
        AccountCreator,
        AccountsAct,
        WritePlannedPaymentRuleDao,
        TransactionRepository,
        TimeConverter,
      ] as const,
    (
      accountDao,
      categoryRepository,
      settingsDao,
      nav,
      plannedPaymentRuleDao,
      plannedPaymentsGenerator,
      categoryCreator,
      accountCreator,
      accountsAct,
      plannedPaymentRuleWriter,
      transactionRepository,
      timeConverter,
    ) =>
      new EditPlannedViewModel(
        accountDao,
        categoryRepository,
        settingsDao,
        nav,
        plannedPaymentRuleDao,
        plannedPaymentsGenerator,
        categoryCreator,
        accountCreator,
        accountsAct,
        plannedPaymentRuleWriter,
        transactionRepository,
        timeConverter,
      ),
  );

  static readonly deps = viewModelDeps(() => [
    AccountDao,
    CategoryRepository,
    SettingsDao,
    Navigation,
    PlannedPaymentRuleDao,
    PlannedPaymentsGenerator,
    CategoryCreator,
    AccountCreator,
    AccountsAct,
    WritePlannedPaymentRuleDao,
    TransactionRepository,
    TimeConverter,
  ]);

  constructor(
    private readonly accountDao: AccountDao,
    private readonly categoryRepository: CategoryRepository,
    private readonly settingsDao: SettingsDao,
    private readonly nav: Navigation,
    private readonly plannedPaymentRuleDao: PlannedPaymentRuleDao,
    private readonly plannedPaymentsGenerator: PlannedPaymentsGenerator,
    private readonly categoryCreator: CategoryCreator,
    private readonly accountCreator: AccountCreator,
    private readonly accountsAct: AccountsAct,
    private readonly plannedPaymentRuleWriter: WritePlannedPaymentRuleDao,
    private readonly transactionRepository: TransactionRepository,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  private readonly transactionType = mutableStateOf<TransactionType>(TransactionType.INCOME);
  private readonly startDate = mutableStateOf<LocalDateTime | null>(null);
  private readonly intervalN = mutableStateOf<number | null>(null);
  private readonly intervalType = mutableStateOf<IntervalType | null>(null);
  private readonly oneTime = mutableStateOf(false);
  private readonly initialTitle = mutableStateOf<string | null>(null);
  private readonly description = mutableStateOf<string | null>(null);
  private readonly account = mutableStateOf<Account | null>(null);
  private readonly category = mutableStateOf<Category | null>(null);
  private readonly amount = mutableDoubleStateOf(0.0);
  private readonly currency = mutableStateOf('');
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly categoryModalVisible = mutableStateOf(false);
  private readonly descriptionModalVisible = mutableStateOf(false);
  private readonly deleteTransactionModalVisible = mutableStateOf(false);
  private readonly transactionTypeModalVisible = mutableStateOf(false);
  private readonly amountModalVisible = mutableStateOf(false);
  private readonly recurringRuleModalData = mutableStateOf<RecurringRuleModalData | null>(null);
  private readonly categoryModalData = mutableStateOf<CategoryModalData | null>(null);
  private readonly accountModalData = mutableStateOf<AccountModalData | null>(null);

  private _loadedRule: PlannedPaymentRule | null = null;
  private editMode = false;
  private title: string | null = null;

  /** @Composable */
  override uiState(): EditPlannedScreenState {
    return EditPlannedScreenState({
      currency: this.getCurrency(),
      categories: this.getCategories(),
      accounts: this.getAccounts(),
      transactionType: this.getTransactionType(),
      startDate: this.getStartDate(),
      intervalN: this.getIntervalN(),
      oneTime: this.getOneTime(),
      account: this.getAccount(),
      category: this.getCategory(),
      amount: this.getAmount(),
      initialTitle: this.getInitialTitle(),
      description: this.getDescription(),
      intervalType: this.getIntervalType(),
      categoryModalVisible: this.getCategoryModalVisibility(),
      categoryModalData: this.getCategoryModalData(),
      accountModalData: this.getAccountModalData(),
      deleteTransactionModalVisible: this.getDeleteTransactionModalVisibility(),
      descriptionModalVisible: this.getDescriptionModalVisibility(),
      amountModalVisible: this.getAmountModalVisibility(),
      transactionTypeModalVisible: this.getTransactionTypeModalVisibility(),
      recurringRuleModalData: this.getRecurringRuleModalData(),
    });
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
  private getAccounts(): ImmutableList<Account> {
    return this.accounts.value;
  }

  /** @Composable */
  private getTransactionType(): TransactionType {
    return this.transactionType.value;
  }

  /** @Composable */
  private getStartDate(): LocalDateTime | null {
    return this.startDate.value;
  }

  /** @Composable */
  private getIntervalN(): number | null {
    return this.intervalN.value;
  }

  /** @Composable */
  private getIntervalType(): IntervalType | null {
    return this.intervalType.value;
  }

  /** @Composable */
  private getOneTime(): boolean {
    return this.oneTime.value;
  }

  /** @Composable */
  private getInitialTitle(): string | null {
    return this.initialTitle.value;
  }

  /** @Composable */
  private getDescription(): string | null {
    return this.description.value;
  }

  /** @Composable */
  private getAccount(): Account | null {
    return this.account.value;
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
  private getCategoryModalVisibility(): boolean {
    return this.categoryModalVisible.value;
  }

  /** @Composable */
  private getDescriptionModalVisibility(): boolean {
    return this.descriptionModalVisible.value;
  }

  /** @Composable */
  private getDeleteTransactionModalVisibility(): boolean {
    return this.deleteTransactionModalVisible.value;
  }

  /** @Composable */
  private getTransactionTypeModalVisibility(): boolean {
    return this.transactionTypeModalVisible.value;
  }

  /** @Composable */
  private getAmountModalVisibility(): boolean {
    return this.amountModalVisible.value;
  }

  /** @Composable */
  private getCategoryModalData(): CategoryModalData | null {
    return this.categoryModalData.value;
  }

  /** @Composable */
  private getAccountModalData(): AccountModalData | null {
    return this.accountModalData.value;
  }

  /** @Composable */
  private getRecurringRuleModalData(): RecurringRuleModalData | null {
    return this.recurringRuleModalData.value;
  }

  override onEvent(event: EditPlannedScreenEvent): void {
    switch (event._tag) {
      case 'OnSave':
        // NOTE(port): Kotlin calls `save()` (default `closeScreen = true`), ignoring `event.closeScreen`.
        this.save();
        break;
      case 'OnDelete':
        this.delete();
        break;
      case 'OnSetTransactionType':
        this.updateTransactionType(event.newTransactionType);
        break;

      case 'OnDescriptionChanged':
        this.updateDescription(event.newDescription);
        break;

      case 'OnCreateAccount':
        this.createAccount(event.data);
        break;
      case 'OnCreateCategory':
        this.createCategory(event.data);
        break;
      case 'OnAccountChanged':
        this.updateAccount(event.newAccount);
        break;
      case 'OnAmountChanged':
        this.updateAmount(event.newAmount);
        break;
      case 'OnTitleChanged':
        this.updateTitle(event.newTitle);
        break;
      case 'OnRuleChanged':
        this.updateRule(event.startDate, event.oneTime, event.intervalN, event.intervalType);
        break;

      case 'OnCategoryChanged':
        this.updateCategory(event.newCategory);
        break;
      case 'OnEditCategory':
        this.editCategory(event.updatedCategory);
        break;
      case 'OnCategoryModalVisible':
        this.categoryModalVisible.value = event.visible;
        break;

      case 'OnCategoryModalDataChanged':
        this.categoryModalData.value = event.categoryModalData;
        break;

      case 'OnAccountModalDataChanged':
        this.accountModalData.value = event.accountModalData;
        break;

      case 'OnDescriptionModalVisible':
        this.descriptionModalVisible.value = event.visible;
        break;

      case 'OnTransactionTypeModalVisible':
        this.transactionTypeModalVisible.value = event.visible;
        break;

      case 'OnAmountModalVisible':
        this.amountModalVisible.value = event.visible;
        break;

      case 'OnDeleteTransactionModalVisible':
        this.deleteTransactionModalVisible.value = event.visible;
        break;

      case 'OnRecurringRuleModalDataChanged':
        this.recurringRuleModalData.value = event.recurringRuleModalData;
        break;
    }
  }

  start(screen: EditPlannedScreen): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.transactionType.value = screen.type;
        this.editMode = screen.plannedPaymentRuleId != null;

        const accounts = yield* this.accountsAct.invoke(undefined);
        if (accounts.length === 0) {
          this.nav.back();
          return;
        }
        this.accounts.value = accounts;
        this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());

        this.reset();

        const plannedPaymentRuleId = screen.plannedPaymentRuleId;
        this._loadedRule =
          (plannedPaymentRuleId != null
            ? yield* ioThread(() =>
                Effect.map(this.plannedPaymentRuleDao.findById(plannedPaymentRuleId), (it) => toLegacyDomain(nn(it))),
              )
            : null) ??
          PlannedPaymentRule({
            startDate: null,
            intervalN: null,
            intervalType: null,
            oneTime: false,
            type: screen.type,
            amount: screen.amount ?? 0.0,
            accountId: screen.accountId ?? first(accounts).id,
            categoryId: screen.categoryId,
            title: screen.title,
            description: screen.description,
          });

        yield* this.display(nn(this._loadedRule));
      }),
    );
  }

  private display(rule: PlannedPaymentRule): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.title = rule.title;

      this.transactionType.value = rule.type;
      this.startDate.value = rule.startDate != null ? this.timeConverter.toLocalDateTime(rule.startDate) : null;
      this.intervalN.value = rule.intervalN;
      this.oneTime.value = rule.oneTime;
      this.intervalType.value = rule.intervalType;
      this.initialTitle.value = rule.title;
      this.description.value = rule.description;
      const selectedAccount = yield* ioThread(() =>
        Effect.map(this.accountDao.findById(rule.accountId), (it) => accountToLegacyDomain(nn(it))),
      );
      this.account.value = selectedAccount;
      const categoryId = rule.categoryId;
      this.category.value =
        categoryId != null ? yield* ioThread(() => this.categoryRepository.findById(CategoryId(categoryId))) : null;
      this.amount.value = rule.amount;

      yield* this.updateCurrency(/* account = */ selectedAccount);
    });
  }

  private updateCurrency(account: Account): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.currency.value = account.currency ?? (yield* this.baseCurrency());
    });
  }

  private baseCurrency(): Effect.Effect<string> {
    return ioThread(() => Effect.map(this.settingsDao.findFirst(), (it) => it.currency));
  }

  private updateRule(
    startDate: LocalDateTime,
    oneTime: boolean,
    intervalN: number | null,
    intervalType: IntervalType | null,
  ): void {
    this._loadedRule = {
      ...this.loadedRule(),
      startDate: this.timeConverter.toUTC(startDate),
      intervalN: intervalN,
      intervalType: intervalType,
      oneTime: oneTime,
    };
    this.startDate.value = startDate;
    this.intervalN.value = intervalN;
    this.intervalType.value = intervalType;
    this.oneTime.value = oneTime;

    this.saveIfEditMode();
  }

  private updateAmount(newAmount: number): void {
    this._loadedRule = {
      ...this.loadedRule(),
      amount: newAmount,
    };
    this.amount.value = newAmount;

    this.saveIfEditMode();
  }

  private updateTitle(newTitle: string | null): void {
    this._loadedRule = {
      ...this.loadedRule(),
      title: newTitle,
    };
    this.title = newTitle;

    this.saveIfEditMode();
  }

  private updateDescription(newDescription: string | null): void {
    this._loadedRule = {
      ...this.loadedRule(),
      description: newDescription,
    };
    this.description.value = newDescription;

    this.saveIfEditMode();
  }

  private updateCategory(newCategory: Category | null): void {
    this._loadedRule = {
      ...this.loadedRule(),
      categoryId: newCategory?.id?.value ?? null,
    };
    this.category.value = newCategory;

    this.saveIfEditMode();
  }

  private updateAccount(newAccount: Account): void {
    this._loadedRule = {
      ...this.loadedRule(),
      accountId: newAccount.id,
    };
    this.account.value = newAccount;

    this.viewModelScope.launch(this.updateCurrency(/* account = */ newAccount));

    this.saveIfEditMode();
  }

  private updateTransactionType(newTransactionType: TransactionType): void {
    this._loadedRule = {
      ...this.loadedRule(),
      type: newTransactionType,
    };
    this.transactionType.value = newTransactionType;

    this.saveIfEditMode();
  }

  private saveIfEditMode(): void {
    if (this.editMode) {
      this.save(false);
    }
  }

  private save(closeScreen = true): void {
    if (!this.validate()) {
      return;
    }

    this.viewModelScope.launch(
      tryCatch(
        Effect.gen({ self: this }, function* () {
          yield* ioThread(() =>
            Effect.gen({ self: this }, function* () {
              const startDate = this.startDate.value;
              this._loadedRule = {
                ...this.loadedRule(),
                type: this.transactionType.value ?? error('no transaction type'),
                startDate: (startDate != null ? this.timeConverter.toUTC(startDate) : null) ?? error('no startDate'),
                intervalN: this.intervalN.value ?? error('no intervalN'),
                intervalType: this.intervalType.value ?? error('no intervalType'),
                categoryId: this.category.value?.id?.value ?? null,
                accountId: this.account.value?.id ?? error('no accountId'),
                title: this.title?.trim() ?? null,
                description: this.description.value?.trim() ?? null,
                amount: this.amount.value ?? error('no amount'),

                isSynced: false,
              };

              yield* this.plannedPaymentRuleWriter.save(toEntity(this.loadedRule()));
              yield* this.plannedPaymentsGenerator.generate(this.loadedRule());
            }),
          );

          if (closeScreen) {
            this.nav.back();
          }
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      ),
    );
  }

  private validate(): boolean {
    if (this.transactionType.value === TransactionType.TRANSFER) {
      return false;
    }

    if (this.amount.value === 0.0) {
      return false;
    }

    return this.oneTime.value ? this.validateOneTime() : this.validateRecurring();
  }

  private validateOneTime(): boolean {
    return this.startDate.value != null;
  }

  private validateRecurring(): boolean {
    return (
      this.startDate.value != null &&
      this.intervalN.value != null &&
      nn(this.intervalN.value) > 0 &&
      this.intervalType.value != null
    );
  }

  private delete(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.deleteTransactionModalVisible.value = false;
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const it = this._loadedRule;
            if (it != null) {
              yield* this.plannedPaymentRuleWriter.deleteById(it.id);
              yield* this.transactionRepository.deletedByRecurringRuleIdAndNoDateTime(
                /* recurringRuleId = */ it.id,
              );
            }
            this.nav.back();
          }),
        );
      }),
    );
  }

  private createCategory(data: CreateCategoryData): void {
    this.viewModelScope.launch(
      this.categoryCreator.createCategory(data, (it) =>
        Effect.gen({ self: this }, function* () {
          this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());

          this.updateCategory(it);
        }),
      ),
    );
  }

  private editCategory(updatedCategory: Category): void {
    this.viewModelScope.launch(
      this.categoryCreator.editCategory(updatedCategory, () =>
        Effect.gen({ self: this }, function* () {
          this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());
        }),
      ),
    );
  }

  private createAccount(data: CreateAccountData): void {
    this.viewModelScope.launch(
      this.accountCreator.createAccount(data, () =>
        Effect.gen({ self: this }, function* () {
          this.accounts.value = yield* this.accountsAct.invoke(undefined);
        }),
      ),
    );
  }

  private reset(): void {
    this._loadedRule = null;

    this.initialTitle.value = null;
    this.description.value = null;
    this.category.value = null;
  }

  /** NOTE(port): Kotlin `private var loadedRule` + `private fun loadedRule()` share a name; the field is `_loadedRule`. */
  private loadedRule(): PlannedPaymentRule {
    return this._loadedRule ?? error('Loaded transaction is null');
  }
}
