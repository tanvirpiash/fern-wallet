import * as fc from 'fast-check';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { TransactionEntity } from './db/entity/TransactionEntity';
import { accountId } from './model/testing/ArbAccount';
import { maybe, or, positiveDoubleExact } from './model/testing/ArbUtils';

export function invalidTransactionEntity(): fc.Arbitrary<TransactionEntity> {
  return or(/* a = */ invalidIncomeOrExpense(), /* b = */ invalidTransfer());
}

export function validTransactionEntity(): fc.Arbitrary<TransactionEntity> {
  return or(/* a = */ validIncomeOrExpense(), /* b = */ validTransfer());
}

export function invalidTransfer(): fc.Arbitrary<TransactionEntity> {
  return fc.gen().map((g) => {
    let entity = g(validTransfer);
    // `entries.shuffled().take(Arb.int(1 until entries.size).bind()).toSet()`
    const take = g(() => fc.integer({ min: 1, max: InvalidTransferReason.entries.length - 1 }));
    const invalidReasons = new Set(
      g(() => fc.shuffledSubarray([...InvalidTransferReason.entries], { minLength: take, maxLength: take })),
    );

    if (invalidReasons.has(InvalidTransferReason.SameAccountAndToAccount)) {
      const accountId = UUID.randomUUID();
      entity = {
        ...entity,
        accountId: accountId,
        toAccountId: accountId,
      };
    }

    if (invalidReasons.has(InvalidTransferReason.MissingToAccount)) {
      entity = {
        ...entity,
        toAccountId: null,
      };
    }

    return entity;
  });
}

export function validTransfer(): fc.Arbitrary<TransactionEntity> {
  return fc.gen().map((g) => {
    const isPlannedPayment = g(fc.boolean);

    const account = g(accountId).value;
    const toAccount = g(() => accountId().filter((it) => it.value !== account)).value;

    return TransactionEntity.create({
      accountId: account,
      type: TransactionType.TRANSFER,
      amount: g(positiveDoubleExact).value,
      toAccountId: toAccount,
      toAmount: g(() => maybe(positiveDoubleExact()))?.value ?? null,
      title: g(() => maybe(string())),
      description: g(() => maybe(string())),
      dateTime: takeIf(g(instant), () => !isPlannedPayment || g(fc.boolean)),
      dueDate: takeIf(g(instant), () => isPlannedPayment || g(fc.boolean)),
      paidForDateTime: takeIf(g(instant), () => !isPlannedPayment || g(fc.boolean)),
      categoryId: g(() => maybe(uuid())),
      recurringRuleId: g(() => maybe(uuid())),
      attachmentUrl: g(() => maybe(string())),
      loanId: g(() => maybe(uuid())),
      loanRecordId: g(() => maybe(uuid())),
      isSynced: g(fc.boolean),
      isDeleted: false,
      id: g(uuid),
    });
  });
}

export function invalidIncomeOrExpense(): fc.Arbitrary<TransactionEntity> {
  return fc.gen().map((g) => {
    let entity = g(validIncomeOrExpense);
    // `entries.shuffled().take(Arb.int(1 until entries.size).bind()).toSet()`
    const take = g(() => fc.integer({ min: 1, max: InvalidIncomeOrExpenseReason.entries.length - 1 }));
    const invalidReasons = new Set(
      g(() => fc.shuffledSubarray([...InvalidIncomeOrExpenseReason.entries], { minLength: take, maxLength: take })),
    );

    if (invalidReasons.has(InvalidIncomeOrExpenseReason.MissingTime)) {
      entity = {
        ...entity,
        dateTime: null,
        dueDate: null,
      };
    }
    if (invalidReasons.has(InvalidIncomeOrExpenseReason.InfiniteAmount)) {
      entity = {
        ...entity,
        amount: Number.POSITIVE_INFINITY,
      };
    }
    if (invalidReasons.has(InvalidIncomeOrExpenseReason.NonPositiveAmount)) {
      entity = {
        ...entity,
        // Kotest `Arb.negativeDouble()` = `Arb.double(-Double.MAX_VALUE, -Double.MIN_VALUE)` incl. -Infinity.
        amount: g(() => or(fc.double({ max: -Number.MIN_VALUE, noNaN: true }), fc.constant(0.0))),
      };
    }

    return entity;
  });
}

export function validIncomeOrExpense(): fc.Arbitrary<TransactionEntity> {
  return fc.gen().map((g) => {
    const isPlannedPayment = g(fc.boolean);

    return TransactionEntity.create({
      accountId: g(uuid),
      type: g(() => fc.constantFrom(TransactionType.INCOME, TransactionType.EXPENSE)),
      amount: g(positiveDoubleExact).value,
      toAccountId: g(() => maybe(accountId()))?.value ?? null,
      toAmount: g(() => maybe(fc.double())),
      title: g(() => maybe(string())),
      description: g(() => maybe(string())),
      dateTime: takeIf(g(instant), () => !isPlannedPayment || g(fc.boolean)),
      dueDate: takeIf(g(instant), () => isPlannedPayment || g(fc.boolean)),
      paidForDateTime: takeIf(g(instant), () => !isPlannedPayment || g(fc.boolean)),
      categoryId: g(() => maybe(uuid())),
      recurringRuleId: g(() => maybe(uuid())),
      attachmentUrl: g(() => maybe(string())),
      loanId: g(() => maybe(uuid())),
      loanRecordId: g(() => maybe(uuid())),
      isSynced: g(fc.boolean),
      isDeleted: false,
      id: g(uuid),
    });
  });
}

export enum InvalidIncomeOrExpenseReason {
  MissingTime = 'MissingTime',
  NonPositiveAmount = 'NonPositiveAmount',
  InfiniteAmount = 'InfiniteAmount',
}

export namespace InvalidIncomeOrExpenseReason {
  export const entries: readonly InvalidIncomeOrExpenseReason[] = [
    InvalidIncomeOrExpenseReason.MissingTime,
    InvalidIncomeOrExpenseReason.NonPositiveAmount,
    InvalidIncomeOrExpenseReason.InfiniteAmount,
  ];
}

export enum InvalidTransferReason {
  MissingToAccount = 'MissingToAccount',
  SameAccountAndToAccount = 'SameAccountAndToAccount',
}

export namespace InvalidTransferReason {
  export const entries: readonly InvalidTransferReason[] = [
    InvalidTransferReason.MissingToAccount,
    InvalidTransferReason.SameAccountAndToAccount,
  ];
}

// region Kotest library Arbs (port helpers, not in the Kotlin file)
/** Kotlin `T.takeIf { predicate }` (the predicate is evaluated lazily, after the receiver is bound). */
function takeIf<T>(self: T, predicate: () => boolean): T | null {
  return predicate() ? self : null;
}

/** Kotest `Arb.string()`: 0..100 printable-ASCII chars (see ArbUtils). */
function string(): fc.Arbitrary<string> {
  return fc.string({ minLength: 0, maxLength: 100 });
}

/** Kotest `Arb.uuid()` (V4). */
function uuid(): fc.Arbitrary<UUID> {
  return fc.uuid({ version: 4 });
}

/**
 * Kotest `Arb.instant()`: uniform in `Instant.MIN..Instant.MAX` with both bounds as edge cases.
 * NOTE(port): js-joda's `Instant.MIN/MAX` are ±1_000_000 years (java.time: ±1_000_000_000 years).
 */
export function instant(): fc.Arbitrary<Instant> {
  return fc.oneof(
    fc.constantFrom(Instant.MIN, Instant.MAX),
    fc
      .tuple(
        fc.bigInt({ min: BigInt(Instant.MIN.epochSecond()), max: BigInt(Instant.MAX.epochSecond()) }),
        fc.integer({ min: 0, max: 999_999_999 }),
      )
      .map(([epochSecond, nanos]) => Instant.ofEpochSecond(Number(epochSecond), nanos)),
  );
}
// endregion
