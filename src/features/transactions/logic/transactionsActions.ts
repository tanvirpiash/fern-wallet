/**
 * Actions of the account / category detail screen (Kotlin `TransactionsViewModel` events): deleting, editing
 * accounts (with the balance adjustment) / categories, paying / skipping planned payments.
 */
import { transaction } from '@ivy/core/db/database';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { editAccount as editAccountWithBalance } from '@ivy/features/accounts/logic/accountCreator';
import { deleteAccount as deleteAccountRow } from '@ivy/features/accounts/logic/accounts';
import { deleteCategory as deleteCategoryRow, type Category } from '@ivy/features/categories/logic/categories';
import { editCategory as saveEditedCategory } from '@ivy/features/categories/logic/categoryCreator';
import { payOrGet as payOrGetPlanned, skipPlannedPayments } from '@ivy/features/planned/logic/plannedPayments';
import { deletedByAccountId as deletePlannedRulesOfAccount } from '@ivy/features/planned/data/plannedPaymentRules';
import { deleteAllByAccountId as deleteTransactionsOfAccount } from '@ivy/features/transactions/data/transactions';
import { transactionOfItem, type TransactionItem } from './transactionItem';

/**
 * Kotlin `deleteAccount`: its transactions, its planned payment rules (soft delete), then the account — in one
 * database transaction (Kotlin's three writes could stop half way, leaving the account without its transactions).
 */
export async function deleteAccount(accountId: string): Promise<void> {
  await transaction(async (tx) => {
    await deleteTransactionsOfAccount(accountId, tx);
    await deletePlannedRulesOfAccount(accountId, tx);
    await deleteAccountRow(accountId, tx);
  });
}

/** Kotlin `deleteCategory`. */
export async function deleteCategory(categoryId: string): Promise<void> {
  await deleteCategoryRow(categoryId);
}

/** Kotlin `UpdateAccountDeletionState`: Delete is enabled once the typed text equals the account / category name. */
export function deletionConfirmed(
  account: Account | null,
  category: Category | null,
  confirmationText: string,
): boolean {
  return account?.name === confirmationText || category?.name === confirmationText;
}

/** Kotlin `editAccount` (`AccountCreator.editAccount`: saves the account and adjusts its balance). */
export async function editAccount(account: Account, newBalance: number): Promise<void> {
  await editAccountWithBalance(account, newBalance);
}

/** Kotlin `editCategory` (`CategoryCreator.editCategory`; a blank name is ignored). */
export async function editCategory(updatedCategory: Category): Promise<void> {
  await saveEditedCategory(updatedCategory);
}

/** Kotlin `payOrGet`: pays (expense) / gets (income) a planned payment now. */
export async function payOrGet(transaction: TransactionItem): Promise<void> {
  await payOrGetPlanned(transactionOfItem(transaction));
}

/** Kotlin `skipTransaction`: deletes the planned occurrence without paying it. */
export async function skipTransaction(transaction: TransactionItem): Promise<void> {
  await payOrGetPlanned(transactionOfItem(transaction), true);
}

/** Kotlin `skipTransactions` ("Skip all" overdue). */
export async function skipTransactions(transactions: readonly TransactionItem[]): Promise<void> {
  await skipPlannedPayments(transactions.map(transactionOfItem));
}
