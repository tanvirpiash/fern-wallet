/**
 * Shared helpers for the Fern domain components: form sessions and the
 * navigation targets the Kotlin list items used.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Routes } from '@fern/navigation/Screens';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';

// ---------------------------------------------------------------- sheets

/**
 * A counter that increases every time `visible` turns true. Key a sheet's form with it so every opening starts from
 * the props (the Kotlin modals did `remember(modal) { … }`).
 */
export function useOpenSession(visible: boolean): number {
  const [session, setSession] = useState(visible ? 1 : 0);
  const [wasVisible, setWasVisible] = useState(visible);
  // state adjusted during render (React's documented pattern for "reset on prop change")
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setSession((s) => s + 1);
  }
  return session;
}

/**
 * The last non-null `value`. Sheets driven by `XModalData | null` keep rendering the last data while they animate out
 * (`visible = modal != null`); key the form by `data.id` so a new opening starts fresh while VM-side updates of the
 * same modal (date/time picked) keep the user's edits.
 */
export function useStickyValue<T>(value: T | null): T | null {
  const [last, setLast] = useState<T | null>(value);
  // state adjusted during render (React's documented pattern for "derive from changed props")
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}

// ---------------------------------------------------------------- navigation

/** Kotlin `onTransactionClick`: every history item (planned ones too) opens `EditTransactionScreen`. */
export function openTransaction(transaction: TransactionItem): void {
  router.push(Routes.editTransaction.href({ initialTransactionId: transaction.id, type: transaction.type }));
}

/** Kotlin account badge tap: the account's transactions. */
export function openAccountTransactions(accountId: string): void {
  router.push(Routes.transactions.href({ accountId, categoryId: null }));
}

/** The Exchange rates screen (where a missing rate is added). */
export function openExchangeRates(): void {
  router.push(Routes.exchangeRates);
}

/** Kotlin category badge tap: the category's transactions. */
export function openCategoryTransactions(categoryId: string): void {
  router.push(Routes.transactions.href({ accountId: null, categoryId }));
}
