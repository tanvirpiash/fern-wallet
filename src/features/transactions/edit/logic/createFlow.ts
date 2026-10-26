/**
 * The create flow's focus rules (Kotlin `EditTransactionScreen`): after the amount → the category (if none) else the
 * title; after the category → the title (if blank) else the amount (if 0); the title's IME "next" → the amount sheet
 * if the amount is 0, otherwise save.
 */
import type { Category } from '@fern/features/categories/data/categories';
import { TransactionType } from '@fern/features/transactions/data/transactions';

export function shouldFocusCategory(category: Category | null): boolean {
  return category == null;
}

export function shouldFocusTitle(title: string, type: TransactionType): boolean {
  return title.trim().length === 0 && type !== TransactionType.TRANSFER;
}

export function shouldFocusAmount(amount: number): boolean {
  return amount === 0.0;
}
