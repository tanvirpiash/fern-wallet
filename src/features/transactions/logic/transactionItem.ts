/**
 * A transaction as the history, planned-payment and report lists show it (what Kotlin's legacy `Transaction` model
 * was): the table row with its tags. Built like Kotlin's `TransactionEntity.toLegacyDomain(tags)`:
 * - `toAmount` is the row's `toAmount`, else the `amount` (never null);
 * - `isSynced` / `isDeleted` are false (the legacy model didn't carry them);
 * - an amount Kotlin's `toBigDecimal()` can't hold (±Infinity) throws `NumberFormatException`.
 * `transactionOfItem` is the way back (Kotlin `Transaction.toEntity()`: the tags are left out), used where a list item
 * is paid / skipped — so a paid planned payment is written with that `toAmount` and the flags false, like Kotlin.
 */
import type { LocalDate } from '@js-joda/core';
import { Money } from '@fern/core/money/decimal';
import type { Tag } from '@fern/features/tags/data/tags';
import type { Transaction } from '../data/transactions';

export interface TransactionItem extends Transaction {
  /** discriminates the history's items (`HistoryItem`) */
  readonly _tag: 'Transaction';
  readonly toAmount: number;
  readonly tags: readonly Tag[];
}

/** A date divider of the history: the day's income / expenses in the base currency. */
export interface DateDivider {
  readonly _tag: 'TransactionHistoryDateDivider';
  readonly date: LocalDate;
  readonly income: number;
  readonly expenses: number;
}

/** A history entry: a day's divider, followed by that day's transactions. */
export type HistoryItem = DateDivider | TransactionItem;

export function transactionItem(t: Transaction, tags: readonly Tag[] = []): TransactionItem {
  // Kotlin `amount.toBigDecimal()` / `(toAmount ?: amount).toBigDecimal()`: throw on a non-finite amount (only
  // then: building the decimal for every row cost more than the rest of the item)
  if (!Number.isFinite(t.amount)) Money.of(t.amount);
  const toAmount = t.toAmount ?? t.amount;
  if (!Number.isFinite(toAmount)) Money.of(toAmount);
  return {
    _tag: 'Transaction',
    accountId: t.accountId,
    type: t.type,
    amount: t.amount,
    toAccountId: t.toAccountId,
    toAmount: t.toAmount ?? t.amount,
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidForDateTime,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: false,
    isDeleted: false,
    id: t.id,
    tags,
  };
}

/** The table row of a list item (Kotlin `Transaction.toEntity()`). */
export function transactionOfItem(t: TransactionItem): Transaction {
  return {
    accountId: t.accountId,
    type: t.type,
    amount: t.amount,
    toAccountId: t.toAccountId,
    toAmount: t.toAmount,
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidForDateTime,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: t.isSynced,
    isDeleted: t.isDeleted,
    id: t.id,
  };
}

/** `item is TransactionItem` */
export function isTransaction(item: HistoryItem): item is TransactionItem {
  return item._tag === 'Transaction';
}

/** `item is DateDivider` */
export function isDateDivider(item: HistoryItem): item is DateDivider {
  return item._tag === 'TransactionHistoryDateDivider';
}
