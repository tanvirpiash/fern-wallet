/**
 * The account / category / tag lists the report and pie chart screens show (table models) and their planned
 * payment actions (pay / skip of the transaction items the report state holds).
 */
import { findAll as findAllAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { findAllCategories, type Category } from '@fern/features/categories/logic/categories';
import { findAllTags, findTagsByText, type Tag } from '@fern/features/tags/logic/tags';
import { toLowerCaseLocal } from '@fern/core/text';
import { payOrGet, skipPlannedPayments } from '@fern/features/planned/logic/plannedPayments';
import { transactionOfItem, type TransactionItem } from '@fern/features/transactions/logic/transactionItem';

/** Every account (Kotlin `AccountsAct`: the table rows, deleted ones left out, by `orderNum`). */
export function loadAccounts(): Promise<readonly Account[]> {
  return findAllAccounts();
}

/** Every valid category (Kotlin `CategoryRepository.findAll`). */
export function loadCategories(): Promise<readonly Category[]> {
  return findAllCategories();
}

/** Kotlin `onTagSearch`: tags whose name contains the (lower-cased, trimmed) search text; every tag when blank. */
export function searchTags(query: string): Promise<readonly Tag[]> {
  const text = toLowerCaseLocal(query).trim();
  return text.length > 0 ? findTagsByText(text) : findAllTags();
}

/** Pays (or gets) a planned transaction, or skips it (Kotlin `PlannedPaymentsLogic.payOrGetLegacy`). */
export async function payOrSkipPlanned(transaction: TransactionItem, skip: boolean): Promise<void> {
  await payOrGet(transactionOfItem(transaction), skip);
}

/** Skips every given planned transaction ("Skip all"). */
export async function skipAllPlanned(transactions: readonly TransactionItem[]): Promise<void> {
  await skipPlannedPayments(transactions.map(transactionOfItem));
}
