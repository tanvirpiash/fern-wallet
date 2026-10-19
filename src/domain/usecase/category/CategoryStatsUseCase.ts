import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { injectable } from '@ivy/di/Hilt';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { CategoryId } from '@ivy/data/model/Category';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { PositiveValue } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { StatSummary } from '../../model/StatSummary';
import type { TimeRange } from '../../model/TimeRange';
import { ExchangeUseCase } from '../exchange/ExchangeUseCase';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class CategoryStatsUseCase {
  static readonly Tag = Context.Service<CategoryStatsUseCase>('com.ivy.domain.usecase.category.CategoryStatsUseCase');
  static readonly layer: Layer.Layer<CategoryStatsUseCase> = injectable(
    CategoryStatsUseCase.Tag,
    () => [DispatchersProvider, ExchangeUseCase] as const,
    (dispatchers, exchangeUseCase) => new CategoryStatsUseCase(dispatchers, exchangeUseCase),
  );

  constructor(
    private readonly dispatchers: DispatchersProvider,
    private readonly exchangeUseCase: ExchangeUseCase,
  ) {}

  calculate(category: CategoryId, range: TimeRange, outCurrency: AssetCode): Effect.Effect<ExchangedCategoryStats>;

  calculate(category: CategoryId, range: TimeRange): Effect.Effect<CategoryStats>;

  calculate(
    category: CategoryId,
    transactions: readonly Transaction[],
    outCurrency: AssetCode,
  ): Effect.Effect<ExchangedCategoryStats>;

  calculate(category: CategoryId, transactions: readonly Transaction[]): Effect.Effect<CategoryStats>;

  calculate(
    category: CategoryId,
    rangeOrTransactions: TimeRange | readonly Transaction[],
    outCurrency?: AssetCode,
  ): Effect.Effect<ExchangedCategoryStats> | Effect.Effect<CategoryStats> {
    void category;
    void rangeOrTransactions;
    void outCurrency;
    // NOTE(port): every overload is `TODO("Not implemented")` (the last one inside `withContext(dispatchers.default)`)
    return Effect.sync(() => TODO('Not implemented'));
  }
}

export interface CategoryStats {
  readonly income: StatSummary;
  readonly expense: StatSummary;
}

export function CategoryStats(p: CategoryStats): CategoryStats {
  return p;
}

// companion object
export namespace CategoryStats {
  export const Zero: CategoryStats = CategoryStats({
    income: StatSummary.Zero,
    expense: StatSummary.Zero,
  });
}

export interface ExchangedCategoryStats {
  readonly income: Option.Option<PositiveValue>;
  readonly expense: Option.Option<PositiveValue>;
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangedCategoryStats(p: ExchangedCategoryStats): ExchangedCategoryStats {
  return p;
}
