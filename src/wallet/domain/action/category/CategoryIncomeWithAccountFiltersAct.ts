import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Category } from '@ivy/data/model/Category';
import type { Transaction } from '@ivy/data/model/Transaction';
import { getAccountId } from '@ivy/data/temp/migration/TempMigrationUtils';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { CalcTrnsIncomeExpenseAct, LegacyCalcTrnsIncomeExpenseAct } from '../transaction/CalcTrnsIncomeExpenseAct';
import type { IncomeExpenseTransferPair } from '../../pure/data/IncomeExpenseTransferPair';

export class CategoryIncomeWithAccountFiltersAct extends FPAction<
  CategoryIncomeWithAccountFiltersAct.Input,
  IncomeExpenseTransferPair
> {
  static readonly Tag = Context.Service<CategoryIncomeWithAccountFiltersAct>(
    'com.ivy.wallet.domain.action.category.CategoryIncomeWithAccountFiltersAct',
  );
  static readonly layer: Layer.Layer<CategoryIncomeWithAccountFiltersAct> = injectable(
    CategoryIncomeWithAccountFiltersAct.Tag,
    () => [CalcTrnsIncomeExpenseAct] as const,
    (calcTrnsIncomeExpenseAct) => new CategoryIncomeWithAccountFiltersAct(calcTrnsIncomeExpenseAct),
  );

  constructor(
    private readonly calcTrnsIncomeExpenseAct: CalcTrnsIncomeExpenseAct,
  ) {
    super();
  }

  protected override compose(input: CategoryIncomeWithAccountFiltersAct.Input): () => Effect.Effect<IncomeExpenseTransferPair> {
    return then(
      () =>
        Effect.gen(function* () {
          const accountFilterSet = new Set(input.accountFilterList.map((it) => it.id));
          return input.transactions
            .filter((it) => (it.category?.value ?? null) === (input.category?.id?.value ?? null))
            .filter((it) => {
              if (accountFilterSet.size === 0) {
                return true;
              } else {
                return accountFilterSet.has(getAccountId(it));
              }
            });
        }),
      (it: Transaction[]) =>
        CalcTrnsIncomeExpenseAct.Input({
          transactions: it,
          baseCurrency: input.baseCurrency,
          accounts: input.accountFilterList,
        }),
      this.calcTrnsIncomeExpenseAct,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CategoryIncomeWithAccountFiltersAct {
  export interface Input {
    readonly transactions: readonly Transaction[];
    readonly accountFilterList: readonly Account[];
    readonly category: Category | null;
    readonly baseCurrency: string;
  }

  export function Input(p: Input): Input {
    return p;
  }
}

/** @deprecated Uses legacy Transaction */
export class LegacyCategoryIncomeWithAccountFiltersAct extends FPAction<
  LegacyCategoryIncomeWithAccountFiltersAct.Input,
  IncomeExpenseTransferPair
> {
  static readonly Tag = Context.Service<LegacyCategoryIncomeWithAccountFiltersAct>(
    'com.ivy.wallet.domain.action.category.LegacyCategoryIncomeWithAccountFiltersAct',
  );
  static readonly layer: Layer.Layer<LegacyCategoryIncomeWithAccountFiltersAct> = injectable(
    LegacyCategoryIncomeWithAccountFiltersAct.Tag,
    () => [LegacyCalcTrnsIncomeExpenseAct] as const,
    (calcTrnsIncomeExpenseAct) => new LegacyCategoryIncomeWithAccountFiltersAct(calcTrnsIncomeExpenseAct),
  );

  constructor(
    private readonly calcTrnsIncomeExpenseAct: LegacyCalcTrnsIncomeExpenseAct,
  ) {
    super();
  }

  protected override compose(input: LegacyCategoryIncomeWithAccountFiltersAct.Input): () => Effect.Effect<IncomeExpenseTransferPair> {
    return then(
      () =>
        Effect.gen(function* () {
          const accountFilterSet = new Set(input.accountFilterList.map((it) => it.id));
          return input.transactions
            .filter((it) => it.categoryId === (input.category?.id?.value ?? null))
            .filter((it) => {
              if (accountFilterSet.size === 0) {
                return true;
              } else {
                return accountFilterSet.has(it.accountId);
              }
            });
        }),
      (it: LegacyTransaction[]) =>
        LegacyCalcTrnsIncomeExpenseAct.Input({
          transactions: it,
          baseCurrency: input.baseCurrency,
          accounts: input.accountFilterList,
        }),
      this.calcTrnsIncomeExpenseAct,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace LegacyCategoryIncomeWithAccountFiltersAct {
  export interface Input {
    readonly transactions: readonly LegacyTransaction[];
    readonly accountFilterList: readonly Account[];
    readonly category: Category | null;
    readonly baseCurrency: string;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
