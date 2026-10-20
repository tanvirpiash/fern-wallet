/**
 * Actions of the account / category detail screen (Kotlin `TransactionsViewModel` events). Account / category
 * deletion and editing and paying / skipping planned payments go through the legacy repositories and logic
 * (in-memory repository caches, balance adjustment, planned-payment rules) via `runLegacy`.
 */
import * as Effect from 'effect/Effect';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import { AccountId } from '@ivy/data/model/Account';
import { type Category, CategoryId } from '@ivy/data/model/Category';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { deletedByAccountId as deletePlannedRulesOfAccount } from '@ivy/features/planned/data/plannedPaymentRules';
import { deleteAllByAccountId as deleteTransactionsOfAccount } from '@ivy/features/transactions/data/transactions';

/** Kotlin `deleteAccount`: its transactions, its planned payment rules (soft delete), then the account. */
export async function deleteAccount(accountId: UUID): Promise<void> {
  await deleteTransactionsOfAccount(accountId);
  await deletePlannedRulesOfAccount(accountId);
  await runLegacy(AccountRepository.Tag.use((it) => it.deleteById(AccountId(accountId))));
}

/** Kotlin `deleteCategory`. */
export async function deleteCategory(categoryId: UUID): Promise<void> {
  await runLegacy(CategoryRepository.Tag.use((it) => it.deleteById(CategoryId(categoryId))));
}

/** Kotlin `UpdateAccountDeletionState`: Delete is enabled once the typed text equals the account / category name. */
export function deletionConfirmed(
  account: LegacyAccount | null,
  category: Category | null,
  confirmationText: string,
): boolean {
  return account?.name === confirmationText || category?.name?.value === confirmationText;
}

/** Kotlin `editAccount` (`AccountCreator.editAccount`: saves the account and adjusts its balance). */
export async function editAccount(account: LegacyAccount, newBalance: number): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((it) => it.editAccount(account, newBalance, () => Effect.void)));
}

/** Kotlin `editCategory` (`CategoryCreator.editCategory`; a blank name is ignored). */
export async function editCategory(updatedCategory: Category): Promise<void> {
  await runLegacy(CategoryCreator.Tag.use((it) => it.editCategory(updatedCategory, () => Effect.void)));
}

/** Kotlin `payOrGet`: pays (expense) / gets (income) a planned payment now. */
export async function payOrGet(transaction: Transaction): Promise<void> {
  await runLegacy(
    PlannedPaymentsLogic.Tag.use((it) => it.payOrGetLegacy(transaction, undefined, undefined, () => Effect.void)),
  );
}

/** Kotlin `skipTransaction`: deletes the planned occurrence without paying it. */
export async function skipTransaction(transaction: Transaction): Promise<void> {
  await runLegacy(
    PlannedPaymentsLogic.Tag.use((it) => it.payOrGetLegacy(transaction, undefined, true, () => Effect.void)),
  );
}

/** Kotlin `skipTransactions` ("Skip all" overdue). */
export async function skipTransactions(transactions: readonly Transaction[]): Promise<void> {
  await runLegacy(
    PlannedPaymentsLogic.Tag.use((it) => it.payOrGetLegacy(transactions, undefined, true, () => Effect.void)),
  );
}
