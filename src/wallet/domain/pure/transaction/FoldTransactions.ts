import * as Arr from 'effect/Array';
import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Effect from 'effect/Effect';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { BigDecimal } from '@ivy/java/math';
import { drop } from '@ivy/kotlin/collections';
import { mapIndexedNel, mapIndexedNelSuspend, nonEmptyListOfZeros } from '../util/Utils';

export type ValueFunction<A> = (transaction: Transaction, arg: A) => BigDecimal;
export type SuspendValueFunction<A> = (transaction: Transaction, arg: A) => Effect.Effect<BigDecimal>;

// @Pure
export function foldTransactions<Arg>(
  transactions: readonly Transaction[],
  valueFunctions: NonEmptyReadonlyArray<ValueFunction<Arg>>,
  arg: Arg,
): NonEmptyReadonlyArray<BigDecimal> {
  return sumTransactionsInternal(
    transactions,
    arg,
    valueFunctions,
  );
}

// @Pure
/**
 * Kotlin `internal tailrec fun`.
 * NOTE(port): `tailrec` compiles to a loop in Kotlin; ported as the equivalent loop (no TCO in JS).
 */
export function sumTransactionsInternal<A>(
  transactions: readonly Transaction[],
  valueFunctionArgument: A,
  valueFunctions: NonEmptyReadonlyArray<ValueFunction<A>>,
  sum: NonEmptyReadonlyArray<BigDecimal> = nonEmptyListOfZeros(valueFunctions.length),
): NonEmptyReadonlyArray<BigDecimal> {
  let trns = transactions;
  let acc = sum;
  while (trns.length !== 0) {
    const first = trns[0];
    acc = mapIndexedNel(acc, (index, sumValue) => {
      const valueFunction = valueFunctions[index];
      return sumValue.plus(valueFunction(first, valueFunctionArgument));
    });
    trns = drop(trns, 1);
  }
  return acc;
}

// @Pure
export function foldTransactionsSuspend<Arg>(
  transactions: readonly Transaction[],
  valueFunctions: NonEmptyReadonlyArray<SuspendValueFunction<Arg>>,
  arg: Arg,
): Effect.Effect<NonEmptyReadonlyArray<BigDecimal>> {
  return sumTransactionsSuspendInternal(
    transactions,
    arg,
    valueFunctions,
  );
}

// @Pure
/**
 * Kotlin `internal tailrec suspend fun`.
 * NOTE(port): `tailrec` compiles to a loop in Kotlin; ported as the equivalent loop (no TCO in JS).
 */
export function sumTransactionsSuspendInternal<A>(
  transactions: readonly Transaction[],
  valueFunctionArgument: A,
  valueFunctions: NonEmptyReadonlyArray<SuspendValueFunction<A>>,
  sum: NonEmptyReadonlyArray<BigDecimal> = nonEmptyListOfZeros(valueFunctions.length),
): Effect.Effect<NonEmptyReadonlyArray<BigDecimal>> {
  return Effect.gen(function* () {
    let trns = transactions;
    let acc = sum;
    while (trns.length !== 0) {
      const first = trns[0];
      acc = yield* mapIndexedNelSuspend(acc, (index, sumValue) =>
        Effect.gen(function* () {
          const valueFunction = valueFunctions[index];
          return sumValue.plus(yield* valueFunction(first, valueFunctionArgument));
        }),
      );
      trns = drop(trns, 1);
    }
    return acc;
  });
}

export function sumTrns<A>(
  transactions: readonly Transaction[],
  valueFunction: SuspendValueFunction<A>,
  argument: A,
): Effect.Effect<BigDecimal> {
  return Effect.gen(function* () {
    return (yield* sumTransactionsSuspendInternal(
      transactions,
      argument,
      Arr.make(valueFunction),
    ))[0];
  });
}

/** @deprecated Uses legacy Transaction */
export const LegacyFoldTransactions = {
  // @Pure
  foldTransactionsSuspend<Arg>(
    transactions: readonly LegacyTransaction[],
    valueFunctions: NonEmptyReadonlyArray<(transaction: LegacyTransaction, arg: Arg) => Effect.Effect<BigDecimal>>,
    arg: Arg,
  ): Effect.Effect<NonEmptyReadonlyArray<BigDecimal>> {
    return LegacyFoldTransactions.sumTransactionsSuspendInternal(
      transactions,
      arg,
      valueFunctions,
    );
  },

  /**
   * @deprecated Kept only to stay compatible with legacy.Transaction
   * NOTE(port): `internal tailrec suspend fun` -> the equivalent loop (no TCO in JS).
   */
  // @Pure
  sumTransactionsSuspendInternal<A>(
    transactions: readonly LegacyTransaction[],
    valueFunctionArgument: A,
    valueFunctions: NonEmptyReadonlyArray<(transaction: LegacyTransaction, arg: A) => Effect.Effect<BigDecimal>>,
    sum: NonEmptyReadonlyArray<BigDecimal> = nonEmptyListOfZeros(valueFunctions.length),
  ): Effect.Effect<NonEmptyReadonlyArray<BigDecimal>> {
    return Effect.gen(function* () {
      let trns = transactions;
      let acc = sum;
      while (trns.length !== 0) {
        const first = trns[0];
        acc = yield* mapIndexedNelSuspend(acc, (index, sumValue) =>
          Effect.gen(function* () {
            const valueFunction = valueFunctions[index];
            return sumValue.plus(yield* valueFunction(first, valueFunctionArgument));
          }),
        );
        trns = drop(trns, 1);
      }
      return acc;
    });
  },

  /** @deprecated Kept only to stay compatible with legacy.Transaction */
  sumTrns<A>(
    transactions: readonly LegacyTransaction[],
    valueFunction: (transaction: LegacyTransaction, arg: A) => Effect.Effect<BigDecimal>,
    argument: A,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      return (yield* LegacyFoldTransactions.sumTransactionsSuspendInternal(
        transactions,
        argument,
        Arr.make(valueFunction),
      ))[0];
    });
  },
};
