import * as Effect from 'effect/Effect';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, mutableStateOf, remember } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { Features } from '@ivy/domain/features/Features';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { thenInvokeAfter } from '@ivy/frp/Composition';
import {
  partition,
  persistentListOf,
  sortedBy,
  sortedByDescending,
  toImmutableList,
  type ImmutableList,
} from '@ivy/kotlin/collections';
import type { CoroutineScope } from '@ivy/kotlin/coroutines';
import { Unit } from '@ivy/kotlin/Kotlin';
import { toInt } from '@ivy/kotlin/math';
import type { UUID } from '@ivy/kotlin/UUID';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { ioThread, scopedIOThread } from '@ivy/legacy/utils/MVVMExt';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { SortOrder } from '@ivy/wallet/domain/data/SortOrder';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import type { CategoriesScreenEvent } from './CategoriesScreenEvent';
import { CategoriesScreenState } from './CategoriesScreenState';
import { CategoryData } from './CategoryData';

/** @Stable @HiltViewModel */
export class CategoriesViewModel extends ComposeViewModel<CategoriesScreenState, CategoriesScreenEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        CategoryCreator,
        CategoryRepository,
        IvyWalletCtx,
        SharedPrefs,
        BaseCurrencyAct,
        AccountsAct,
        TrnsWithRangeAndAccFiltersAct,
        LegacyCategoryIncomeWithAccountFiltersAct,
        Features,
        TimeProvider,
        TimeConverter,
      ] as const,
    (
      categoryCreator,
      categoryRepository,
      ivyContext,
      sharedPrefs,
      baseCurrencyAct,
      accountsAct,
      trnsWithRangeAndAccFiltersAct,
      categoryIncomeWithAccountFiltersAct,
      features,
      timeProvider,
      timeConverter,
    ) =>
      new CategoriesViewModel(
        categoryCreator,
        categoryRepository,
        ivyContext,
        sharedPrefs,
        baseCurrencyAct,
        accountsAct,
        trnsWithRangeAndAccFiltersAct,
        categoryIncomeWithAccountFiltersAct,
        features,
        timeProvider,
        timeConverter,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    CategoryCreator,
    CategoryRepository,
    IvyWalletCtx,
    SharedPrefs,
    BaseCurrencyAct,
    AccountsAct,
    TrnsWithRangeAndAccFiltersAct,
    LegacyCategoryIncomeWithAccountFiltersAct,
    Features,
    TimeProvider,
    TimeConverter,
  ]);

  constructor(
    private readonly categoryCreator: CategoryCreator,
    private readonly categoryRepository: CategoryRepository,
    private readonly ivyContext: IvyWalletCtx,
    private readonly sharedPrefs: SharedPrefs,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly accountsAct: AccountsAct,
    private readonly trnsWithRangeAndAccFiltersAct: TrnsWithRangeAndAccFiltersAct,
    private readonly categoryIncomeWithAccountFiltersAct: LegacyCategoryIncomeWithAccountFiltersAct,
    private readonly features: Features,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  private readonly baseCurrency = mutableStateOf('');
  private readonly categories = mutableStateOf<ImmutableList<CategoryData>>(persistentListOf<CategoryData>());
  private readonly searchQuery = mutableStateOf('');
  private readonly reorderModalVisible = mutableStateOf(false);
  private readonly categoryModalData = mutableStateOf<CategoryModalData | null>(null);
  private readonly sortModalVisible = mutableStateOf(false);
  private readonly sortOrder = mutableStateOf(SortOrder.DEFAULT);

  /** @Composable — a hook: call it during render. */
  override uiState(): CategoriesScreenState {
    LaunchedEffect([], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return CategoriesScreenState({
      baseCurrency: this.getBaseCurrency(),
      categories: this.getCategories(),
      reorderModalVisible: this.getReorderModalVisible(),
      categoryModalData: this.getCategoryModalData(),
      sortOrder: this.getSortOrder(),
      sortModalVisible: this.getSortModalVisible(),
      compactCategoriesModeEnabled: this.getCompactCategoriesMode(),
      showCategorySearchBar: this.getShowCategorySearchBar(),
    });
  }

  /** @Composable */
  private getCompactCategoriesMode(): boolean {
    return this.features.compactCategoriesMode.asEnabledState();
  }

  /** @Composable */
  private getShowCategorySearchBar(): boolean {
    return this.features.showCategorySearchBar.asEnabledState();
  }

  /** @Composable */
  private getBaseCurrency(): string {
    return this.baseCurrency.value;
  }

  /** @Composable */
  private getCategories(): ImmutableList<CategoryData> {
    const allCats = this.categories.value;
    const query = this.searchQuery.value;
    return remember(
      () =>
        toImmutableList(
          allCats.filter((it) =>
            // NOTE(port): Kotlin calls `name.toString()` on the `NotBlankTrimmedString` value class, which gives
            // "NotBlankTrimmedString(value=…)" (so e.g. "value" matches every category); kept as is.
            String(it.category.name)
              .toLowerCase()
              .includes(this.searchQuery.value.toLowerCase().trim()),
          ),
        ),
      [allCats, query],
    );
  }

  /** @Composable */
  private getReorderModalVisible(): boolean {
    return this.reorderModalVisible.value;
  }

  /** @Composable */
  private getCategoryModalData(): CategoryModalData | null {
    return this.categoryModalData.value;
  }

  /** @Composable */
  private getSortOrder(): SortOrder {
    return this.sortOrder.value;
  }

  /** @Composable */
  private getSortModalVisible(): boolean {
    return this.sortModalVisible.value;
  }

  private allAccounts: readonly Account[] = [];
  private transactions: readonly Transaction[] = [];

  private start(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.initialise();
        yield* this.loadCategories();
      }),
    );
  }

  private initialise(): Effect.Effect<void> {
    return ioThread(() =>
      Effect.gen({ self: this }, function* () {
        const range = toRange(
          TimePeriod.currentMonth(this.ivyContext.startDayOfMonth),
          this.ivyContext.startDayOfMonth,
          this.timeConverter,
          this.timeProvider,
        ); // this must be monthly

        this.allAccounts = yield* this.accountsAct.invoke(Unit);
        this.baseCurrency.value = yield* this.baseCurrencyAct.invoke(Unit);

        const accountIds = thenMap(
          () => Effect.succeed(this.allAccounts),
          (it: Account) => it.id,
        );
        this.transactions = yield* this.trnsWithRangeAndAccFiltersAct.invoke(
          TrnsWithRangeAndAccFiltersAct.Input({
            range: range,
            accountIdFilterSet: yield* thenInvokeAfter(accountIds, (it: UUID[]) => new Set(it)),
          }),
        );

        const sortOrder = SortOrder.from(
          this.sharedPrefs.getInt(SharedPrefs.CATEGORY_SORT_ORDER, SortOrder.DEFAULT.orderNum),
        );

        this.sortOrder.value = sortOrder;
      }),
    );
  }

  private loadCategories(): Effect.Effect<void> {
    return scopedIOThread((scope) =>
      Effect.gen({ self: this }, function* () {
        const categories = yield* mapAsync(yield* this.categoryRepository.findAll(), scope, (it) =>
          Effect.gen({ self: this }, function* () {
            const catIncomeExpense = yield* this.categoryIncomeWithAccountFiltersAct.invoke(
              LegacyCategoryIncomeWithAccountFiltersAct.Input({
                transactions: this.transactions,
                accountFilterList: this.allAccounts,
                category: it,
                baseCurrency: this.baseCurrency.value,
              }),
            );

            return CategoryData({
              category: it,
              monthlyBalance: catIncomeExpense.income.minus(catIncomeExpense.expense).toDouble(),
              monthlyIncome: catIncomeExpense.income.toDouble(),
              monthlyExpenses: catIncomeExpense.expense.toDouble(),
            });
          }),
        );

        const sortedList = toImmutableList(this.sortList(categories, this.sortOrder.value));
        this.categories.value = sortedList;
      }),
    );
  }

  private updateSearchQuery(queryString: string): void {
    this.searchQuery.value = queryString;
  }

  private reorder(newOrder: readonly CategoryData[], sortOrder: SortOrder = SortOrder.DEFAULT): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const sortedList = toImmutableList(this.sortList(newOrder, sortOrder));

      if (sortOrder === SortOrder.DEFAULT) {
        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            for (const [index, categoryData] of sortedList.entries()) {
              yield* this.categoryRepository.save({ ...categoryData.category, orderNum: index });
            }
          }),
        );
      }

      yield* ioThread(() =>
        Effect.sync(() => {
          this.sharedPrefs.putInt(SharedPrefs.CATEGORY_SORT_ORDER, sortOrder.orderNum);
        }),
      );

      this.categories.value = sortedList;
      this.sortOrder.value = sortOrder;
    });
  }

  private sortList(categoryData: readonly CategoryData[], sortOrder: SortOrder): CategoryData[] {
    switch (sortOrder) {
      case SortOrder.DEFAULT:
        return sortedBy(categoryData, (it) => it.category.orderNum);

      case SortOrder.BALANCE_AMOUNT: {
        const [nonZero, zero] = partition(
          sortedByDescending(categoryData, (it) => it.monthlyBalance),
          (it) => toInt(it.monthlyBalance) !== 0,
        ); // Partition into non-zero and zero lists
        return [...nonZero, ...zero];
      }

      case SortOrder.ALPHABETICAL:
        return sortedBy(categoryData, (it) => it.category.name.value);

      case SortOrder.EXPENSES:
        return sortedByDescending(categoryData, (it) => it.monthlyExpenses);

      default:
        // NOTE(port): unreachable — `when` over the enum is exhaustive in Kotlin.
        throw new Error(`NoWhenBranchMatchedException: ${sortOrder.name}`);
    }
  }

  private createCategory(data: CreateCategoryData): Effect.Effect<void> {
    return this.categoryCreator.createCategory(data, () => this.loadCategories());
  }

  override onEvent(event: CategoriesScreenEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'OnReorder':
            yield* this.reorder(event.newOrder, event.sortOrder);
            break;
          case 'OnCreateCategory':
            yield* this.createCategory(event.createCategoryData);
            break;
          case 'OnReorderModalVisible': {
            this.reorderModalVisible.value = event.visible;
            break;
          }

          case 'OnSortOrderModalVisible': {
            this.sortModalVisible.value = event.visible;
            break;
          }

          case 'OnCategoryModalVisible': {
            this.categoryModalData.value = event.categoryModalData;
            break;
          }

          case 'OnSearchQueryUpdate':
            this.updateSearchQuery(event.queryString);
            break;
        }
      }),
    );
  }
}

/**
 * NOTE(port): `scope.async { transform(it) }` for every item + `awaitAll()` -> `Effect.all` with unbounded
 * concurrency (the children are joined by the caller, like `awaitAll`). `scope` is kept for the 1:1 signature.
 */
export function mapAsync<T, R>(
  self: Iterable<T>,
  _scope: CoroutineScope,
  transform: (it: T) => Effect.Effect<R>,
): Effect.Effect<R[]> {
  return Effect.all(Array.from(self, (it) => transform(it)), { concurrency: 'unbounded' });
}
