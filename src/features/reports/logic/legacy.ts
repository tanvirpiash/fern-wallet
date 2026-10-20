/**
 * Calls into the not-yet-migrated shared domain code used by the report and pie chart screens (`runLegacy`), plus
 * the category / tag lists they show (table models). The legacy `Account` of `AccountsAct` has the table model's
 * shape.
 */
import * as Effect from 'effect/Effect';
import type * as Context from 'effect/Context';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { findAllCategories, type Category } from '@ivy/features/categories/logic/categories';
import { findAllTags, findTagsByText, type Tag } from '@ivy/features/tags/logic/tags';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { fromLegacyTransaction } from '@ivy/data/repository/tableModels';
import { payOrGet, skipPlannedPayments } from '@ivy/features/planned/logic/plannedPayments';

/** The app runtime's instance of a legacy service. */
export function legacyService<T>(tag: Context.Service<T, T>): Promise<T> {
  return runLegacy(Effect.service(tag));
}

/** Every account (`AccountsAct`). */
export async function loadLegacyAccounts(): Promise<readonly Account[]> {
  const act = await legacyService(AccountsAct.Tag);
  return runLegacy(act.invoke(undefined));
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
