import * as Effect from 'effect/Effect';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { LaunchedEffect, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import type { Category } from '@ivy/data/model/Category';
import type { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { Features } from '@ivy/domain/features/Features';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { AllTrnsAct } from '@ivy/wallet/domain/action/transaction/AllTrnsAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import type { SearchEvent } from './SearchEvent';
import { SearchState } from './SearchState';

// @Stable
// @HiltViewModel
export class SearchViewModel extends ComposeViewModel<SearchState, SearchEvent> {
  static readonly make = viewModelFactory(
    () => [TrnsWithDateDivsAct, AccountsAct, CategoryRepository, BaseCurrencyAct, AllTrnsAct, Features] as const,
    (trnsWithDateDivsAct, accountsAct, categoryRepository, baseCurrencyAct, allTrnsAct, features) =>
      new SearchViewModel(trnsWithDateDivsAct, accountsAct, categoryRepository, baseCurrencyAct, allTrnsAct, features),
  );
  static readonly deps = viewModelDeps(() => [
    TrnsWithDateDivsAct,
    AccountsAct,
    CategoryRepository,
    BaseCurrencyAct,
    AllTrnsAct,
    Features,
  ]);

  constructor(
    private readonly trnsWithDateDivsAct: TrnsWithDateDivsAct,
    private readonly accountsAct: AccountsAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly allTrnsAct: AllTrnsAct,
    private readonly features: Features,
  ) {
    super();
  }

  private readonly transactions = mutableStateOf<ImmutableList<TransactionHistoryItem>>(persistentListOf());
  private readonly baseCurrency = mutableStateOf<string>(getDefaultFIATCurrency().currencyCode);
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly categories = mutableStateOf<ImmutableList<Category>>(persistentListOf());
  private readonly searchQuery = mutableStateOf('');

  /** @Composable — a hook. */
  getShouldShowAccountSpecificColorInTransactions(): boolean {
    return this.features.showAccountColorsInTransactions.asEnabledState();
  }

  /** @Composable */
  override uiState(): SearchState {
    LaunchedEffect([], () => Effect.sync(() => this.search(this.searchQuery.value)));

    return SearchState({
      searchQuery: this.searchQuery.value,
      transactions: this.transactions.value,
      baseCurrency: this.baseCurrency.value,
      accounts: this.accounts.value,
      categories: this.categories.value,
      shouldShowAccountSpecificColorInTransactions: this.getShouldShowAccountSpecificColorInTransactions(),
    });
  }

  override onEvent(event: SearchEvent): void {
    switch (event._tag) {
      case 'Search':
        this.search(event.query);
        break;
    }
  }

  private search(query: string): void {
    this.searchQuery.value = query;
    const normalizedQuery = query.toLowerCase().trim();

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const queryResult = yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const filteredTransactions = (yield* this.allTrnsAct.invoke(undefined)).filter(
              (transaction) =>
                this.matchesQuery(transaction.title, normalizedQuery) ||
                this.matchesQuery(transaction.description, normalizedQuery),
            );
            return toImmutableList(
              yield* this.trnsWithDateDivsAct.invoke(
                TrnsWithDateDivsAct.Input({
                  baseCurrency: yield* this.baseCurrencyAct.invoke(undefined),
                  transactions: filteredTransactions,
                }),
              ),
            );
          }),
        );

        this.transactions.value = queryResult;
        this.baseCurrency.value = yield* this.baseCurrencyAct.invoke(undefined);
        this.accounts.value = yield* this.accountsAct.invoke(undefined);
        this.categories.value = toImmutableList(yield* this.categoryRepository.findAll());
      }),
    );
  }

  /** `private fun NotBlankTrimmedString?.matchesQuery(query: String): Boolean` */
  private matchesQuery(self: NotBlankTrimmedString | null, query: string): boolean {
    return self?.value?.toLowerCase()?.includes(query) === true;
  }
}
