import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { injectable } from '@ivy/di/Hilt';
import { BigDecimal } from '@ivy/java/math';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenFilter } from '@ivy/frp/action/CompositionFilter';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { then } from '@ivy/frp/Composition';
import { error, Unit } from '@ivy/kotlin/Kotlin';
import { type ImmutableList, sortedByDescending, toImmutableList } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';
import type { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { R } from '@ivy/R';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { filterExcluded } from '@ivy/wallet/domain/pure/account/AccountFunctions';
import type { IncomeExpenseTransferPair } from '@ivy/wallet/domain/pure/data/IncomeExpenseTransferPair';
import { CategoryAmount } from '../CategoryAmount';

export class PieChartAct extends FPAction<PieChartAct.Input, PieChartAct.Output> {
  static readonly Tag = Context.Service<PieChartAct>('com.ivy.piechart.action.PieChartAct');
  static readonly layer: Layer.Layer<PieChartAct> = injectable(
    PieChartAct.Tag,
    () =>
      [
        AccountsAct,
        TrnsWithRangeAndAccFiltersAct,
        LegacyCalcTrnsIncomeExpenseAct,
        CategoryRepository,
        LegacyCategoryIncomeWithAccountFiltersAct,
      ] as const,
    (
      accountsAct,
      trnsWithRangeAndAccFiltersAct,
      calcTrnsIncomeExpenseAct,
      categoryRepository,
      categoryIncomeWithAccountFiltersAct,
    ) =>
      new PieChartAct(
        accountsAct,
        trnsWithRangeAndAccFiltersAct,
        calcTrnsIncomeExpenseAct,
        categoryRepository,
        categoryIncomeWithAccountFiltersAct,
      ),
  );

  constructor(
    private readonly accountsAct: AccountsAct,
    private readonly trnsWithRangeAndAccFiltersAct: TrnsWithRangeAndAccFiltersAct,
    private readonly calcTrnsIncomeExpenseAct: LegacyCalcTrnsIncomeExpenseAct,
    private readonly categoryRepository: CategoryRepository,
    private readonly categoryIncomeWithAccountFiltersAct: LegacyCategoryIncomeWithAccountFiltersAct,
  ) {
    super();
  }

  private readonly accountTransfersCategory: Category = Category({
    name: NotBlankTrimmedString.unsafe(stringRes(R.string.account_transfers)),
    color: ColorInt(RedLight.toArgb()),
    icon: IconAsset.unsafe('transfer'),
    id: CategoryId(UUID.randomUUID()),
    orderNum: 0.0,
  });

  protected override compose(input: PieChartAct.Input): () => Effect.Effect<PieChartAct.Output> {
    return then(
      () => this.getUsableAccounts(input.accountIdFilterList, () => this.accountsAct.invoke(Unit)),
      (it: readonly [readonly Account[], ReadonlySet<UUID>]) =>
        Effect.gen({ self: this }, function* () {
          const accountsUsed = it[0];
          const accountIdFilterSet = it[1];

          const transactions: readonly Transaction[] =
            input.existingTransactions.length === 0
              ? yield* this.trnsWithRangeAndAccFiltersAct.invoke(
                  TrnsWithRangeAndAccFiltersAct.Input({
                    range: input.range,
                    accountIdFilterSet: accountIdFilterSet,
                  }),
                )
              : input.existingTransactions;

          return [accountsUsed, transactions] as const;
        }),
      (it: readonly [readonly Account[], readonly Transaction[]]) =>
        Effect.gen({ self: this }, function* () {
          const accountsUsed = it[0];
          const transactions = it[1];

          const incomeExpenseTransfer = yield* this.calcTrnsIncomeExpenseAct.invoke(
            LegacyCalcTrnsIncomeExpenseAct.Input({
              transactions: transactions,
              accounts: accountsUsed,
              baseCurrency: input.baseCurrency,
            }),
          );

          const categoryAmounts = then(
            () =>
              this.calculateCategoryAmounts({
                type: input.type,
                baseCurrency: input.baseCurrency,
                allCategories: () =>
                  Effect.map(
                    this.categoryRepository.findAll(),
                    // add null element for unspecified category
                    (all): readonly (Category | null)[] => [...all, null],
                  ),
                transactions: () => Effect.succeed(transactions),
                accountsUsed: () => Effect.succeed(accountsUsed),
                addAssociatedTransToCategoryAmt: input.existingTransactions.length !== 0,
              }),
            (it: readonly CategoryAmount[]) =>
              this.addAccountTransfersCategory({
                showAccountTransfersCategory: input.showAccountTransfersCategory,
                type: input.type,
                accountTransfersCategory: this.accountTransfersCategory,
                accountIdFilterSet: new Set(input.accountIdFilterList),
                incomeExpenseTransfer: () => Effect.succeed(incomeExpenseTransfer),
                categoryAmounts: () => Effect.succeed(it),
                transactions: () => Effect.succeed(transactions),
              }),
          );

          return [incomeExpenseTransfer, yield* categoryAmounts()] as const;
        }),
      (it: readonly [IncomeExpenseTransferPair, readonly CategoryAmount[]]) =>
        Effect.gen({ self: this }, function* () {
          const totalAmount = yield* this.calculateTotalAmount(input.type, input.treatTransferAsIncExp, () =>
            Effect.succeed(it[0]),
          );

          const catAmountList = it[1];

          return [totalAmount, catAmountList] as const;
        }),
      (it: readonly [BigDecimal, readonly CategoryAmount[]]) =>
        PieChartAct.Output({ totalAmount: it[0].toDouble(), categoryAmounts: toImmutableList(it[1]) }),
    );
  }

  // @Pure
  private getUsableAccounts(
    accountIdFilterList: readonly UUID[],

    // @SideEffect
    allAccounts: () => Effect.Effect<readonly Account[]>,
  ): Effect.Effect<readonly [readonly Account[], ReadonlySet<UUID>]> {
    return Effect.gen(function* () {
      const accountsUsed: () => Effect.Effect<readonly Account[]> =
        accountIdFilterList.length === 0
          ? then(allAccounts, filterExcluded)
          : thenFilter(allAccounts, (it: Account) => accountIdFilterList.includes(it.id));

      const accountsUsedIds = thenMap(accountsUsed, (it: Account) => it.id);
      const accountsUsedIDSet = then(accountsUsedIds, (it: UUID[]): ReadonlySet<UUID> => new Set(it));

      // NOTE(port): like Kotlin, `accountsUsed` (and so `allAccounts`) runs twice.
      return [yield* accountsUsed(), yield* accountsUsedIDSet()] as const;
    });
  }

  // @Pure
  private calculateCategoryAmounts(p: {
    type: TransactionType;
    baseCurrency: string;
    addAssociatedTransToCategoryAmt?: boolean;

    // @SideEffect
    allCategories: () => Effect.Effect<readonly (Category | null)[]>;

    // @SideEffect
    transactions: () => Effect.Effect<readonly Transaction[]>;

    // @SideEffect
    accountsUsed: () => Effect.Effect<readonly Account[]>;
  }): Effect.Effect<readonly CategoryAmount[]> {
    const { type, baseCurrency, allCategories, transactions, accountsUsed } = p;
    const addAssociatedTransToCategoryAmt = p.addAssociatedTransToCategoryAmt ?? false;
    return Effect.gen({ self: this }, function* () {
      const trans = yield* transactions();
      const accUsed = yield* accountsUsed();

      const mapped = thenMap(allCategories, (category: Category | null) =>
        Effect.gen({ self: this }, function* () {
          const categoryTransactions = yield* this.asyncIo(() =>
            Effect.sync((): readonly Transaction[] => {
              if (addAssociatedTransToCategoryAmt) {
                return trans.filter((it) => it.type === type && it.categoryId === (category?.id?.value ?? null));
              } else {
                return [];
              }
            }),
          );

          const catIncomeExpense = yield* this.categoryIncomeWithAccountFiltersAct.invoke(
            LegacyCategoryIncomeWithAccountFiltersAct.Input({
              transactions: trans,
              accountFilterList: accUsed,
              category: category,
              baseCurrency: baseCurrency,
            }),
          );

          return CategoryAmount({
            category: category,
            amount: (() => {
              switch (type) {
                case TransactionType.INCOME:
                  return catIncomeExpense.income.toDouble();
                case TransactionType.EXPENSE:
                  return catIncomeExpense.expense.toDouble();
                default:
                  return error(`not supported transactionType - ${type}`);
              }
            })(),
            associatedTransactions: yield* categoryTransactions.await(),
            isCategoryUnspecified: category == null,
          });
        }),
      );
      const filtered = thenFilter(mapped, (catAmt: CategoryAmount) => catAmt.amount !== 0.0);
      const catAmtList = then(filtered, (it: CategoryAmount[]) => sortedByDescending(it, (ca) => ca.amount));

      return yield* catAmtList();
    });
  }

  // @Pure
  private calculateTotalAmount(
    type: TransactionType,
    treatTransferAsIncExp: boolean,

    // @SideEffect
    incomeExpenseTransfer: () => Effect.Effect<IncomeExpenseTransferPair>,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      const incExpQuad = yield* incomeExpenseTransfer();
      switch (type) {
        case TransactionType.INCOME:
          return incExpQuad.income.plus(treatTransferAsIncExp ? incExpQuad.transferIncome : BigDecimal.ZERO);

        case TransactionType.EXPENSE:
          return incExpQuad.expense.plus(treatTransferAsIncExp ? incExpQuad.transferExpense : BigDecimal.ZERO);

        default:
          return BigDecimal.ZERO;
      }
    });
  }

  // @Pure
  private addAccountTransfersCategory(p: {
    showAccountTransfersCategory: boolean;
    type: TransactionType;
    accountTransfersCategory: Category;
    accountIdFilterSet: ReadonlySet<UUID>;

    // @SideEffect
    transactions: () => Effect.Effect<readonly Transaction[]>;

    // @SideEffect
    incomeExpenseTransfer: () => Effect.Effect<IncomeExpenseTransferPair>;

    // @SideEffect
    categoryAmounts: () => Effect.Effect<readonly CategoryAmount[]>;
  }): Effect.Effect<readonly CategoryAmount[]> {
    const {
      showAccountTransfersCategory,
      type,
      accountTransfersCategory,
      accountIdFilterSet,
      transactions,
      incomeExpenseTransfer,
      categoryAmounts,
    } = p;
    return Effect.gen(function* () {
      const incExpQuad = yield* incomeExpenseTransfer();

      let catAmtList: () => Effect.Effect<readonly CategoryAmount[]>;
      // NOTE(port): Kotlin `BigDecimal ==` is `equals` (scale-sensitive), kept as `.equals(BigDecimal.ZERO)`.
      if (
        !showAccountTransfersCategory ||
        (incExpQuad.transferIncome.equals(BigDecimal.ZERO) && incExpQuad.transferExpense.equals(BigDecimal.ZERO))
      ) {
        catAmtList = then(categoryAmounts, (it: readonly CategoryAmount[]) =>
          sortedByDescending(it, (ca) => ca.amount),
        );
      } else {
        const amt =
          type === TransactionType.INCOME
            ? incExpQuad.transferIncome.toDouble()
            : incExpQuad.transferExpense.toDouble();

        const categoryTrans = (yield* transactions())
          .filter((it) => it.type === TransactionType.TRANSFER)
          .filter((it) => {
            if (type === TransactionType.EXPENSE) {
              return accountIdFilterSet.has(it.accountId);
            } else {
              // NOTE(port): `Set.contains(null)` is false in Kotlin too.
              return it.toAccountId != null && accountIdFilterSet.has(it.toAccountId);
            }
          });

        const withTransfers = then(categoryAmounts, (it: readonly CategoryAmount[]) => [
          ...it,
          CategoryAmount({
            category: accountTransfersCategory,
            amount: amt,
            associatedTransactions: categoryTrans,
            isCategoryUnspecified: true,
          }),
        ]);
        catAmtList = then(withTransfers, (it: CategoryAmount[]) => sortedByDescending(it, (ca) => ca.amount));
      }

      return yield* catAmtList();
    });
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace PieChartAct {
  export interface Input {
    readonly baseCurrency: string;
    readonly range: FromToTimeRange;
    readonly type: TransactionType;
    readonly accountIdFilterList: readonly UUID[];
    readonly treatTransferAsIncExp: boolean;
    readonly showAccountTransfersCategory: boolean;
    readonly existingTransactions: readonly Transaction[];
  }

  export function Input(
    p: Omit<Input, 'treatTransferAsIncExp' | 'showAccountTransfersCategory' | 'existingTransactions'> & {
      treatTransferAsIncExp?: boolean;
      showAccountTransfersCategory?: boolean;
      existingTransactions?: readonly Transaction[];
    },
  ): Input {
    const treatTransferAsIncExp = p.treatTransferAsIncExp ?? false;
    return {
      ...p,
      treatTransferAsIncExp,
      showAccountTransfersCategory: p.showAccountTransfersCategory ?? treatTransferAsIncExp,
      existingTransactions: p.existingTransactions ?? [],
    };
  }

  export interface Output {
    readonly totalAmount: number;
    readonly categoryAmounts: ImmutableList<CategoryAmount>;
  }

  export function Output(p: Output): Output {
    return p;
  }
}
