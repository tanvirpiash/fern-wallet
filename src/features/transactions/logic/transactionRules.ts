/**
 * Transactions as the app reads and writes them (Kotlin `TransactionRepository` + `TransactionMapper`): every
 * repository read / write went through the domain mapping (`toDomain` then `toEntity`), which drops invalid rows and
 * normalizes the rest. `toRepositoryForm` reproduces that round trip on a table row:
 * - left out: deleted rows, rows without a time (no `dateTime` and no `dueDate`), rows whose account (or a
 *   transfer's destination account) doesn't map (missing, deleted, blank name), a non-positive / non-finite amount,
 *   transfers without a destination or to the same account;
 * - normalized: title / description trimmed (blank → null), a non-transfer loses `toAccountId` / `toAmount`, a
 *   transfer's invalid `toAmount` becomes the amount, a settled row loses its `dueDate`, `attachmentUrl` = null,
 *   `isSynced` = true.
 *
 * The reads keep the DAO's SQL and order (`../data/transactions`). The tags the repository attached to the domain
 * transactions are separate lookups (`transactionTagIds`, `allTransactionTagIds`).
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { isPositiveNumber } from '@fern/core/money/currency';
import { notBlankTrimmed } from '@fern/core/values';
import { findAccount, validAccountsById } from '@fern/features/accounts/logic/accounts';
import { allTagIdsByAssociatedId, findTagsOfMany } from '@fern/features/tags/logic/tags';
import * as transactions from '../data/transactions';
import { TransactionType, type Transaction } from '../data/transactions';

export { TransactionType, type Transaction };

/** Why the domain mapping rejected a row (the order of Kotlin's checks). */
export type TransactionRejection =
  | 'deleted'
  | 'noTime'
  | 'noSourceAccount'
  | 'notPositiveAmount'
  | 'noDestinationAccountId'
  | 'selfTransfer'
  | 'noDestinationAccount';

/** Kotlin `TransactionMapper.toDomain`'s failures; null when the row maps. `isValidAccount` = the account maps. */
export function transactionRejection(
  t: Transaction,
  isValidAccount: (id: string) => boolean,
): TransactionRejection | null {
  if (t.isDeleted) return 'deleted';
  if ((t.dateTime ?? t.dueDate) == null) return 'noTime';
  return accountsAndAmountRejection(t, isValidAccount);
}

/** `transactionRejection`'s checks after "deleted" and "no time" (rows a query already limited to dated, live ones). */
export function accountsAndAmountRejection(
  t: Pick<Transaction, 'accountId' | 'amount' | 'type' | 'toAccountId'>,
  isValidAccount: (id: string) => boolean,
): TransactionRejection | null {
  if (!isValidAccount(t.accountId)) return 'noSourceAccount';
  if (!isPositiveNumber(t.amount)) return 'notPositiveAmount';
  if (t.type === TransactionType.TRANSFER) {
    if (t.toAccountId == null) return 'noDestinationAccountId';
    if (t.accountId === t.toAccountId) return 'selfTransfer';
    if (!isValidAccount(t.toAccountId)) return 'noDestinationAccount';
  }
  return null;
}

/** Kotlin `toDomain()` then `toEntity()`: the row the old repository wrote / read for `t`, or null (rejected). */
export function toRepositoryForm(t: Transaction, isValidAccount: (id: string) => boolean): Transaction | null {
  if (transactionRejection(t, isValidAccount) != null) return null;
  const time = (t.dateTime ?? t.dueDate) as Instant;
  const transfer = t.type === TransactionType.TRANSFER;
  const settled = t.dateTime != null;
  return {
    accountId: t.accountId,
    type: t.type,
    amount: t.amount,
    toAccountId: transfer ? t.toAccountId : null,
    toAmount: transfer ? (t.toAmount != null && isPositiveNumber(t.toAmount) ? t.toAmount : t.amount) : null,
    title: notBlankTrimmed(t.title),
    description: notBlankTrimmed(t.description),
    dateTime: settled ? time : null,
    categoryId: t.categoryId,
    dueDate: settled ? null : time,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidForDateTime,
    attachmentUrl: null,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: true,
    isDeleted: false,
    id: t.id,
  };
}

/** `toRepositoryForm` with the accounts looked up in the database (one transaction). */
export async function repositoryForm(t: Transaction, db: Db = appDb): Promise<Transaction | null> {
  const valid = new Set<string>();
  for (const id of [t.accountId, t.toAccountId]) {
    if (id != null && (await findAccount(id, db)) != null) valid.add(id);
  }
  return toRepositoryForm(t, (id) => valid.has(id));
}

/** The repository form of every row that maps, in row order. */
async function mapRows(rows: readonly Transaction[], db: Db = appDb): Promise<Transaction[]> {
  if (rows.length === 0) return [];
  const accounts = await validAccountsById(db);
  return rows.flatMap((row) => toRepositoryForm(row, (id) => accounts.has(id)) ?? []);
}

async function mapRow(row: Transaction | null, db: Db = appDb): Promise<Transaction | null> {
  return row != null ? repositoryForm(row, db) : null;
}

// ---------------------------------------------------------------- writes

/**
 * Kotlin `transactionRepository.save(mapper.toDomain(entity))`: writes the repository form of `t`; nothing is written
 * when the mapping fails.
 */
export async function writeTransaction(t: Transaction, db: Db = appDb): Promise<void> {
  const row = await repositoryForm(t, db);
  if (row != null) await transactions.save(row, db);
}

// ---------------------------------------------------------------- reads (TransactionRepository)

export async function findAllTransactions(): Promise<Transaction[]> {
  return mapRows(await transactions.findAll());
}

/** `findAllTransactions` whose time (`dateTime`, else `dueDate`) is in the range, both ends included. */
export async function findTransactionsWithTimeBetween(from: Instant, to: Instant): Promise<Transaction[]> {
  return mapRows(await transactions.findAllWithTimeBetween(from, to));
}

export async function findTransaction(id: string): Promise<Transaction | null> {
  return mapRow(await transactions.findById(id));
}

/** The transactions with these ids, deleted rows (skipped planned payments) left out. */
export async function findTransactionsByIds(ids: readonly string[]): Promise<Transaction[]> {
  return mapRows((await transactions.findByIds(ids)).filter((it) => !it.isDeleted));
}

export async function findIncomeByAccount(accountId: string): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByTypeAndAccount(TransactionType.INCOME, accountId));
}

export async function findExpensesByAccount(accountId: string): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByTypeAndAccount(TransactionType.EXPENSE, accountId));
}

export async function findTransfersByAccount(accountId: string): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByTypeAndAccount(TransactionType.TRANSFER, accountId));
}

export async function findTransfersToAccount(toAccountId: string): Promise<Transaction[]> {
  return mapRows(await transactions.findAllTransfersToAccount(toAccountId));
}

export async function findTransactionsBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return mapRows(await transactions.findAllBetween(startDate, endDate));
}

export async function findByAccountAndBetween(
  accountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByAccountAndBetween(accountId, startDate, endDate, db), db);
}

/** The transfers to the account dated in the range. */
export async function findTransfersToAccountAndBetween(
  toAccountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllTransfersToAccountAndBetween(toAccountId, startDate, endDate, db), db);
}

export async function findDueBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return mapRows(await transactions.findAllDueToBetween(startDate, endDate));
}

export async function findDueBetweenByCategory(
  startDate: Instant,
  endDate: Instant,
  categoryId: string,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllDueToBetweenByCategory(startDate, endDate, categoryId));
}

export async function findDueBetweenByCategoryUnspecified(
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllDueToBetweenByCategoryUnspecified(startDate, endDate));
}

export async function findDueBetweenByAccount(
  startDate: Instant,
  endDate: Instant,
  accountId: string,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllDueToBetweenByAccount(startDate, endDate, accountId));
}

export async function findByCategoryAndTypeAndBetween(
  categoryId: string,
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByCategoryAndTypeAndBetween(categoryId, type, startDate, endDate));
}

export async function findUnspecifiedAndTypeAndBetween(
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllUnspecifiedAndTypeAndBetween(type, startDate, endDate));
}

export async function findUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return mapRows(await transactions.findAllUnspecifiedAndBetween(startDate, endDate));
}

export async function findByCategoryAndBetween(
  categoryId: string,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByCategoryAndBetween(categoryId, startDate, endDate));
}

export async function findByRecurringRuleId(recurringRuleId: string, db: Db = appDb): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByRecurringRuleId(recurringRuleId, db), db);
}

export async function findLoanTransaction(loanId: string, db: Db = appDb): Promise<Transaction | null> {
  return mapRow(await transactions.findLoanTransaction(loanId, db), db);
}

export async function findLoanRecordTransaction(loanRecordId: string, db: Db = appDb): Promise<Transaction | null> {
  return mapRow(await transactions.findLoanRecordTransaction(loanRecordId, db), db);
}

export async function findAllByLoanId(loanId: string): Promise<Transaction[]> {
  return mapRows(await transactions.findAllByLoanId(loanId));
}

// ---------------------------------------------------------------- tags of transactions

/**
 * The tag ids `findAllBetween` / `findByIds` attached (Kotlin `tagRepository.findByAssociatedId(ids)`): transaction
 * id → the ids of its valid tags.
 */
export async function transactionTagIds(transactionIds: readonly string[]): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  for (const [id, tags] of await findTagsOfMany(transactionIds)) {
    result.set(
      id,
      tags.map((it) => it.id),
    );
  }
  return result;
}

/** The tag ids `findAll` attached (Kotlin `tagRepository.findByAllTagsForAssociations()`, every association). */
export function allTransactionTagIds(): Promise<Map<string, string[]>> {
  return allTagIdsByAssociatedId();
}
