import * as Effect from 'effect/Effect';
import { LaunchedEffect, mutableDoubleStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import type { Category } from '@ivy/data/model/Category';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import type { PlannedPaymentsScreenEvent } from './PlannedPaymentsScreenEvent';
import { PlannedPaymentsScreenState } from './PlannedPaymentsScreenState';

/** @Stable @HiltViewModel */
export class PlannedPaymentsViewModel extends ComposeViewModel<PlannedPaymentsScreenState, PlannedPaymentsScreenEvent> {
  static readonly make = viewModelFactory(
    () => [SettingsDao, PlannedPaymentsLogic, CategoryRepository, AccountsAct] as const,
    (settingsDao, plannedPaymentsLogic, categoriesRepository, accountsAct) =>
      new PlannedPaymentsViewModel(settingsDao, plannedPaymentsLogic, categoriesRepository, accountsAct),
  );

  static readonly deps = viewModelDeps(() => [SettingsDao, PlannedPaymentsLogic, CategoryRepository, AccountsAct]);

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly categoriesRepository: CategoryRepository,
    private readonly accountsAct: AccountsAct,
  ) {
    super();
  }

  private readonly currency = mutableStateOf('');
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly oneTimePlannedPayment = mutableStateOf<ImmutableList<PlannedPaymentRule>>(persistentListOf());
  private readonly recurringPlannedPayment = mutableStateOf<ImmutableList<PlannedPaymentRule>>(persistentListOf());
  private readonly oneTimeIncome = mutableDoubleStateOf(0.0);
  private readonly oneTimeExpenses = mutableDoubleStateOf(0.0);
  private readonly recurringIncome = mutableDoubleStateOf(0.0);
  private readonly recurringExpenses = mutableDoubleStateOf(0.0);
  private readonly isOneTimePaymentsExpanded = mutableStateOf(true);
  private readonly isRecurringPaymentsExpanded = mutableStateOf(true);

  /** @Composable */
  override uiState(): PlannedPaymentsScreenState {
    LaunchedEffect([], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return PlannedPaymentsScreenState({
      currency: this.getCurrency(),
      categories: this.getCategories(),
      accounts: this.getAccounts(),
      oneTimeIncome: this.getOneTimeIncome(),
      oneTimeExpenses: this.getOneTimeExpenses(),
      recurringExpenses: this.getRecurringExpenses(),
      recurringIncome: this.getRecurringIncome(),
      recurringPlannedPayment: this.getRecurringPlannedPayment(),
      oneTimePlannedPayment: this.getOneTimePlannedPayment(),
      isOneTimePaymentsExpanded: this.getOneTimePaymentsExpanded(),
      isRecurringPaymentsExpanded: this.getRecurringPaymentsExpanded(),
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
  private getOneTimePlannedPayment(): ImmutableList<PlannedPaymentRule> {
    return this.oneTimePlannedPayment.value;
  }

  /** @Composable */
  private getRecurringPlannedPayment(): ImmutableList<PlannedPaymentRule> {
    return this.recurringPlannedPayment.value;
  }

  /** @Composable */
  private getOneTimeExpenses(): number {
    return this.oneTimeExpenses.value;
  }

  /** @Composable */
  private getOneTimeIncome(): number {
    return this.oneTimeIncome.value;
  }

  /** @Composable */
  private getRecurringExpenses(): number {
    return this.recurringExpenses.value;
  }

  /** @Composable */
  private getRecurringIncome(): number {
    return this.recurringIncome.value;
  }

  /** @Composable */
  private getRecurringPaymentsExpanded(): boolean {
    return this.isRecurringPaymentsExpanded.value;
  }

  /** @Composable */
  private getOneTimePaymentsExpanded(): boolean {
    return this.isOneTimePaymentsExpanded.value;
  }

  override onEvent(event: PlannedPaymentsScreenEvent): void {
    switch (event._tag) {
      case 'OnOneTimePaymentsExpanded': {
        this.isOneTimePaymentsExpanded.value = event.isExpanded;
        break;
      }
      case 'OnRecurringPaymentsExpanded': {
        this.isRecurringPaymentsExpanded.value = event.isExpanded;
        break;
      }
    }
  }

  private start(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const settings = yield* ioThread(() => this.settingsDao.findFirst());
        this.currency.value = settings.currency;

        this.categories.value = toImmutableList(yield* this.categoriesRepository.findAll());
        this.accounts.value = yield* this.accountsAct.invoke(undefined);

        this.oneTimePlannedPayment.value = toImmutableList(yield* ioThread(() => this.plannedPaymentsLogic.oneTime()));
        this.oneTimeIncome.value = yield* ioThread(() => this.plannedPaymentsLogic.oneTimeIncome());
        this.oneTimeExpenses.value = yield* ioThread(() => this.plannedPaymentsLogic.oneTimeExpenses());

        this.recurringPlannedPayment.value = toImmutableList(
          yield* ioThread(() => this.plannedPaymentsLogic.recurring()),
        );
        this.recurringIncome.value = yield* ioThread(() => this.plannedPaymentsLogic.recurringIncome());
        this.recurringExpenses.value = yield* ioThread(() => this.plannedPaymentsLogic.recurringExpenses());
      }),
    );
  }
}
