/**
 * Budget numbers (Kotlin `BudgetViewModel`): what each budget spent this month, the biggest app budget, the sum of
 * the category budgets and how much of it is left.
 */
import { t } from '@fern/core/i18n';
import type { Budget } from '../data/budgets';
import { isCategoryBudget, parseAccountIds, parseCategoryIds } from './budgetIds';
import { exactSum } from '@fern/core/money/decimal';
import { displaysAsZero, formatAmount } from '@fern/core/money/format';

export interface DisplayBudget {
  readonly budget: Budget;
  readonly spentAmount: number;
}

/** A transaction of the month as the budgets see it. */
export interface BudgetTransaction {
  readonly type: 'Income' | 'Expense' | 'Transfer';
  readonly accountId: string;
  readonly categoryId: string | null;
  /** an expense's amount in the base currency (null when it can't be exchanged); unused for the other types */
  readonly baseAmount: number | null;
  /** the currency without an exchange rate when an expense's `baseAmount` is null for that reason */
  readonly missingRateCurrency?: string | null;
}

/** Each budget's account / category filters, parsed once (every budget is checked against every transaction). */
const filtersOf = new WeakMap<
  Budget,
  { readonly accounts: ReadonlySet<string>; readonly categories: ReadonlySet<string> }
>();

function filters(budget: Budget) {
  let parsed = filtersOf.get(budget);
  if (parsed == null) {
    parsed = { accounts: new Set(parseAccountIds(budget)), categories: new Set(parseCategoryIds(budget)) };
    filtersOf.set(budget, parsed);
  }
  return parsed;
}

/** Whether the budget counts the transaction: in its accounts and categories (no filter = all). */
export function budgetIncludes(budget: Budget, it: BudgetTransaction): boolean {
  const { accounts, categories } = filters(budget);
  if (accounts.size !== 0 && !accounts.has(it.accountId)) return false;
  return categories.size === 0 || (it.categoryId != null && categories.has(it.categoryId));
}

/**
 * The budget's spending: its expenses (in the base currency) in its accounts and categories (no filter = all).
 * Income and transfers are ignored; an expense that can't be exchanged is left out (counts 0).
 */
export function calculateSpentAmount(budget: Budget, transactions: readonly BudgetTransaction[]): number {
  const amounts: number[] = [];
  for (const it of transactions) {
    if (!budgetIncludes(budget, it)) continue;
    amounts.push(it.type === 'Expense' ? (it.baseAmount ?? 0.0) : 0.0);
  }
  return exactSum(amounts);
}

/** The currencies of expenses that some budget would count but couldn't (no exchange rate), sorted. */
export function budgetsMissingCurrencies(
  budgets: readonly Budget[],
  transactions: readonly BudgetTransaction[],
): string[] {
  const missing = new Set<string>();
  for (const it of transactions) {
    if (it.type !== 'Expense' || it.missingRateCurrency == null) continue;
    if (budgets.some((budget) => budgetIncludes(budget, it))) missing.add(it.missingRateCurrency);
  }
  return [...missing].sort();
}

/** The biggest app (no categories) budget, 0 when there's none. */
export function appBudgetMax(budgets: readonly Budget[]): number {
  const amounts = budgets.filter((it) => !isCategoryBudget(it)).map((it) => it.amount);
  return amounts.length === 0 ? 0.0 : amounts.reduce((max, it) => (it > max ? it : max));
}

export function categoryBudgetsTotal(budgets: readonly Budget[]): number {
  return exactSum(budgets.filter(isCategoryBudget).map((it) => it.amount));
}

/** The category budgets' total minus what they spent (negative = exceeded). */
export function calculateTotalRemainingBudget(budgets: readonly DisplayBudget[], categoryBudgetsTotal: number): number {
  const spent = exactSum(budgets.filter((it) => isCategoryBudget(it.budget)).map((it) => it.spentAmount));
  return exactSum([categoryBudgetsTotal, -spent]);
}

/**
 * A budget's battery: the share spent, whether it is exceeded and what's left (or over). Exceeded only when the
 * overspend shows as at least one cent (100.004 of 100 is not "exceeded by 0.00"). Null for a 0 budget (no battery).
 */
export function budgetProgress(
  amount: number,
  spent: number,
  currency = '',
): { readonly percentSpent: number; readonly exceeded: boolean; readonly left: number } | null {
  if (amount === 0) return null;
  const remaining = exactSum([amount, -spent]);
  const exceeded = remaining < 0 && !displaysAsZero(remaining, currency);
  return { percentSpent: spent / amount, exceeded, left: exceeded ? -remaining : Math.max(remaining, 0) };
}

/** "…left from category budgets" / "budget exceeded by…"; null without category budgets. */
export function totalRemainingBudgetText(
  totalRemainingBudget: number,
  categoryBudgetsTotal: number,
  baseCurrency: string,
): string | null {
  if (!(categoryBudgetsTotal > 0)) return null;
  const budgetExceeded = totalRemainingBudget < 0 && !displaysAsZero(totalRemainingBudget, baseCurrency);
  return t(
    budgetExceeded ? 'budget_exceeded_info' : 'total_budget_info',
    formatAmount(Math.abs(totalRemainingBudget), baseCurrency),
    baseCurrency,
  );
}
