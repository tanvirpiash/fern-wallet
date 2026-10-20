/**
 * The account / category / tag lists the report and pie chart screens show (table models) and their planned
 * payment actions (pay / skip of the legacy `Transaction`s the report state holds).
 */
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { findAll as findAllAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import { findAllCategories, type Category } from '@ivy/features/categories/logic/categories';
import { findAllTags, findTagsByText, type Tag } from '@ivy/features/tags/logic/tags';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { fromLegacyTransaction } from '@ivy/data/repository/tableModels';
import { payOrGet, skipPlannedPayments } from '@ivy/features/planned/logic/plannedPayments';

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
export async function payOrSkipPlanned(transaction: LegacyTransaction, skip: boolean): Promise<void> {
  await payOrGet(fromLegacyTransaction(transaction), skip);
}

/** Skips every given planned transaction ("Skip all"). */
export async function skipAllPlanned(transactions: readonly LegacyTransaction[]): Promise<void> {
  await skipPlannedPayments(transactions.map(fromLegacyTransaction));
}
