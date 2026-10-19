import * as Option from 'effect/Option';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { convertToLocal } from '@ivy/base/time/TimeConversionExt';
import type { Expense, Income, Transaction, Transfer } from '@ivy/data/model/Transaction';
import { getAccountId } from '@ivy/data/temp/migration/TempMigrationUtils';
import type { LocalDate } from '@ivy/java/time';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { accountCurrency } from '../account/AccountFunctions';

// @Pure
export function expenses(transactions: readonly Transaction[]): Transaction[] {
  return transactions.filter((it): it is Expense => it._tag === 'Expense');
}

// @Pure
export function incomes(transactions: readonly Transaction[]): Transaction[] {
  return transactions.filter((it): it is Income => it._tag === 'Income');
}

// @Pure
export function transfers(transactions: readonly Transaction[]): Transaction[] {
  return transactions.filter((it): it is Transfer => it._tag === 'Transfer');
}

// @Pure
export function isUpcoming(transaction: Transaction, dateNow: LocalDate): boolean {
  const dueDate = convertToLocal(transaction.time).toLocalDate() ?? null;
  if (dueDate == null) return false;
  return dateNow.isBefore(dueDate) || dateNow.isEqual(dueDate);
}

// @Pure
export function isOverdue(transaction: Transaction, dateNow: LocalDate): boolean {
  const dueDate = convertToLocal(transaction.time).toLocalDate() ?? null;
  if (dueDate == null) return false;
  return dateNow.isAfter(dueDate);
}

// @Pure
export function trnCurrency(
  transaction: Transaction,
  accounts: readonly Account[],
  baseCurrency: string,
): Option.Option<string> {
  const account = accounts.find((it) => it.id === getAccountId(transaction)) ?? null;
  if (account == null) return Option.fromNullishOr(baseCurrency);
  return Option.fromNullishOr(accountCurrency(account, baseCurrency));
}

/** @deprecated Uses legacy Transaction */
export const LegacyTrnFunctions = {
  // @Pure
  expenses(transactions: readonly LegacyTransaction[]): LegacyTransaction[] {
    return transactions.filter((it) => it.type === TransactionType.EXPENSE);
  },

  // @Pure
  incomes(transactions: readonly LegacyTransaction[]): LegacyTransaction[] {
    return transactions.filter((it) => it.type === TransactionType.INCOME);
  },

  // @Pure
  trnCurrency(
    transaction: LegacyTransaction,
    accounts: readonly Account[],
    baseCurrency: string,
  ): Option.Option<string> {
    const account = accounts.find((it) => it.id === transaction.accountId) ?? null;
    if (account == null) return Option.fromNullishOr(baseCurrency);
    return Option.fromNullishOr(accountCurrency(account, baseCurrency));
  },
};
