import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { BigDecimal } from '@ivy/java/math';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { SuspendValueFunction } from './FoldTransactions';

export type CategoryValueFunction = SuspendValueFunction<CategoryValueFunctions.Argument>;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CategoryValueFunctions {
  export interface Argument {
    readonly categoryId: UUID | null;
    readonly accounts: readonly Account[];

    // @SideEffect
    readonly exchangeToBaseCurrency: (
      fromCurrency: Option.Option<string>,
      amount: BigDecimal,
    ) => Effect.Effect<Option.Option<BigDecimal>>;
  }

  export function Argument(p: Argument): Argument {
    return p;
  }

  export function balance(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      if (transaction.categoryId === arg.categoryId) {
        switch (transaction.type) {
          case TransactionType.INCOME:
            return yield* toBaseCurrencyOrZero(transaction.amount, arg, transaction.accountId);
          case TransactionType.EXPENSE:
            return (yield* toBaseCurrencyOrZero(transaction.amount, arg, transaction.accountId)).negate();
          case TransactionType.TRANSFER:
            return BigDecimal.ZERO;
        }
      } else {
        return BigDecimal.ZERO;
      }
    });
  }

  export function income(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      if (transaction.categoryId === arg.categoryId) {
        switch (transaction.type) {
          case TransactionType.INCOME:
            return yield* toBaseCurrencyOrZero(transaction.amount, arg, transaction.accountId);
          default:
            return BigDecimal.ZERO;
        }
      } else {
        return BigDecimal.ZERO;
      }
    });
  }

  export function expense(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      if (transaction.categoryId === arg.categoryId) {
        switch (transaction.type) {
          case TransactionType.EXPENSE:
            return yield* toBaseCurrencyOrZero(transaction.amount, arg, transaction.accountId);
          default:
            return BigDecimal.ZERO;
        }
      } else {
        return BigDecimal.ZERO;
      }
    });
  }

  export function incomeCount(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    return Effect.sync(() => {
      if (transaction.categoryId === arg.categoryId) {
        switch (transaction.type) {
          case TransactionType.INCOME:
            return BigDecimal.ONE;
          default:
            return BigDecimal.ZERO;
        }
      } else {
        return BigDecimal.ZERO;
      }
    });
  }

  export function expenseCount(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    return Effect.sync(() => {
      if (transaction.categoryId === arg.categoryId) {
        switch (transaction.type) {
          case TransactionType.EXPENSE:
            return BigDecimal.ONE;
          default:
            return BigDecimal.ZERO;
        }
      } else {
        return BigDecimal.ZERO;
      }
    });
  }

  /** Kotlin `private suspend fun BigDecimal.toBaseCurrencyOrZero(arg, accountId)` */
  function toBaseCurrencyOrZero(
    self: BigDecimal,
    arg: Argument,
    accountId: UUID,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      return Option.getOrNull(yield* convertToBaseCurrency(self, accountId, arg)) ?? BigDecimal.ZERO;
    });
  }

  /** Kotlin `private suspend fun BigDecimal.convertToBaseCurrency(accountId, arg)` */
  function convertToBaseCurrency(
    self: BigDecimal,
    accountId: UUID,
    arg: Argument,
  ): Effect.Effect<Option.Option<BigDecimal>> {
    const trnCurrency = Option.fromNullishOr(arg.accounts.find((it) => it.id === accountId)?.currency ?? null);
    return arg.exchangeToBaseCurrency(trnCurrency, self);
  }
}
