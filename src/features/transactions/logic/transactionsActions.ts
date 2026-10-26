/**
 * Actions of the account / category detail screen (Kotlin `TransactionsViewModel` events): deleting, editing
 * accounts (with the balance adjustment) / categories, paying / skipping planned payments.
 */
import { transaction } from '@fern/core/db/database';
import { t } from '@fern/core/i18n';
import { findById as findAccountRow, type Account } from '@fern/features/accounts/data/accounts';
import { editAccount as editAccountWithBalance } from '@fern/features/accounts/logic/accountCreator';
import {
  deleteAccount as deleteAccountRow,
  findAllAccounts,
  type ValidAccount,
} from '@fern/features/accounts/logic/accounts';
import { countByAccountId as countLoansOfAccount } from '@fern/features/loans/data/loans';
import { moveLoansOfAccount } from '@fern/features/loans/logic/loanWrites';
import { deleteCategory as deleteCategoryRow, type Category } from '@fern/features/categories/logic/categories';
import { editCategory as saveEditedCategory } from '@fern/features/categories/logic/categoryCreator';
import { payOrGet as payOrGetPlanned, skipPlannedPayments } from '@fern/features/planned/logic/plannedPayments';
import { deletedByAccountId as deletePlannedRulesOfAccount } from '@fern/features/planned/data/plannedPaymentRules';
import {
  deleteAllByAccountId as deleteTransactionsOfAccount,
  detachTransfersOfAccount,
} from '@fern/features/transactions/data/transactions';
import { transactionOfItem, type TransactionItem } from './transactionItem';

/** What deleting an account that has loans asks first: where to move them. */
export interface LoanMoveOptions {
  /** the loans on the account or with a record on it (0 = nothing to move) */
  readonly loanCount: number;
  /** the account's currency (null when it doesn't exist) */
  readonly currency: string | null;
  /** the other accounts: those in the account's currency first, then the others (each group in the accounts' order) */
  readonly accounts: readonly ValidAccount[];
}

export async function loanMoveOptions(accountId: string): Promise<LoanMoveOptions> {
  const [loanCount, all] = await Promise.all([countLoansOfAccount(accountId), findAllAccounts()]);
  const currency = all.find((it) => it.id === accountId)?.currency ?? null;
  const others = all.filter((it) => it.id !== accountId);
  return {
    loanCount,
    currency,
    accounts: [...others.filter((it) => it.currency === currency), ...others.filter((it) => it.currency !== currency)],
  };
}

/**
 * Kotlin `deleteAccount`: its transactions, its planned payment rules (soft delete), then the account — in one
 * database transaction (Kotlin's three writes could stop half way, leaving the account without its transactions).
 * Departing from Kotlin (user decisions 2026-10-25): its loans and the loan records on it first move to
 * `moveLoansTo` (`moveLoansOfAccount`; an account with loans needs one, else `AccountHasLoansError` and nothing is
 * deleted), and its transfers with other accounts become the other account's expense (money left it) / income (money
 * arrived on it), so the other account's balance and history stay as they were (Kotlin deleted the transfers from it
 * and kept the ones to it, which then counted nowhere).
 */
export async function deleteAccount(accountId: string, moveLoansTo: string | null = null): Promise<void> {
  await transaction(async (tx) => {
    await moveLoansOfAccount(accountId, moveLoansTo, tx);
    // the history of the other account keeps saying where the money went / came from
    const name = (await findAccountRow(accountId, tx))?.name.trim() ?? '';
    await detachTransfersOfAccount(
      accountId,
      { income: t('transfer_from_account', name), expense: t('transfer_to_account', name) },
      tx,
    );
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
