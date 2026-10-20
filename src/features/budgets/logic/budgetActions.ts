/**
 * Budget writes (Kotlin `BudgetCreator` + `BudgetViewModel.reorder`). Invalid input (blank name, amount ≤ 0) is
 * ignored; a failing write is logged, like Kotlin's `catch { e.printStackTrace() }`.
 */
import * as Crypto from 'expo-crypto';
import { findMaxOrderNum, deleteById, save, type Budget } from '../data/budgets';
import type { DisplayBudget } from './budgetTotals';

export interface CreateBudgetData {
  readonly name: string;
  readonly amount: number;
  readonly categoryIdsSerialized: string | null;
  readonly accountIdsSerialized: string | null;
}

async function logErrors(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (e) {
    console.error(e);
  }
}

const isBlank = (s: string): boolean => s.trim().length === 0;

/** Adds the budget after the last one. */
export async function createBudget(data: CreateBudgetData): Promise<void> {
  if (isBlank(data.name)) return;
  if (data.amount <= 0) return;
  await logErrors(async () => {
    const maxOrderNum = await findMaxOrderNum();
    await save({
      name: data.name.trim(),
      amount: data.amount,
      categoryIdsSerialized: data.categoryIdsSerialized,
      accountIdsSerialized: data.accountIdsSerialized,
      orderId: maxOrderNum != null ? maxOrderNum + 1 : 0.0,
      isSynced: false,
      isDeleted: false,
      id: Crypto.randomUUID().toLowerCase(),
    });
  });
}

export async function editBudget(updatedBudget: Budget): Promise<void> {
  if (isBlank(updatedBudget.name)) return;
  if (updatedBudget.amount <= 0.0) return;
  await logErrors(() => save({ ...updatedBudget, isSynced: false }));
}

export async function deleteBudget(budget: Budget): Promise<void> {
  await logErrors(() => deleteById(budget.id));
}

/** Stores the list's positions as the budgets' order. */
export async function reorderBudgets(newOrder: readonly DisplayBudget[]): Promise<void> {
  for (const [index, item] of newOrder.entries()) {
    await save({ ...item.budget, orderId: index, isSynced: false });
  }
}
