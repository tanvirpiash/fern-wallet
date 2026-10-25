/**
 * Category statistics of a period (Kotlin `WalletCategoryLogic`, used by the category detail screen): balance,
 * income, expenses and history of a category — or of the transactions without a category ("unspecified") — and their
 * upcoming / overdue planned payments, in the base currency.
 *
 * The transactions are the repository reads (`transactionRules`: invalid rows left out); amounts are converted with
 * the deprecated exchange helper (`sumInBaseCurrency`: codes compared as stored, missing rate = 1:1). An empty
 * `accountFilterSet` means every account.
 */
import { startOfToday } from '@ivy/core/time/clock';
import { type FromToTimeRange, rangeFrom, overdueTo, rangeTo, upcomingFrom } from '@ivy/core/time/period';
import {
  accountAmountInBaseCurrency,
  accountCurrencies,
  sumInBaseCurrency,
  type AccountAmount,
} from '@ivy/features/exchange-rates/logic/exchangeRates';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import {
  findByCategoryAndBetween,
  findByCategoryAndTypeAndBetween,
  findDueBetweenByCategory,
  findDueBetweenByCategoryUnspecified,
  findUnspecifiedAndBetween,
  findUnspecifiedAndTypeAndBetween,
  TransactionType,
  type Transaction,
} from '@ivy/features/transactions/logic/transactionRules';

/** The transactions of the filtered accounts (all of them when the filter is empty). */
export function ofAccounts<T extends { readonly accountId: string }>(
  list: readonly T[],
  accountFilterSet: ReadonlySet<string>,
): T[] {
  return list.filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId));
}

/** A transaction's amount and type (a table row, or the legacy model with its amount as a double). */
export interface TypedAmount extends AccountAmount {
  readonly type: TransactionType;
}

/**
 * Kotlin `historyByCategory(category, range, accountFilterSet, transactions)`: the category's transactions of the
 * range — or `transactions` when given and not empty — of the filtered accounts.
 */
export async function historyByCategory(
  categoryId: string,
  range: FromToTimeRange,
  accountFilterSet: ReadonlySet<string> = new Set(),
): Promise<Transaction[]> {
  return ofAccounts(await findByCategoryAndBetween(categoryId, rangeFrom(range), rangeTo(range)), accountFilterSet);
}

/**
 * Kotlin `calculateCategoryBalance`: income − expenses of `history` (the category's history of the period, see
 * `historyByCategory`) in the base currency; transfers count 0.
 */
export async function categoryBalance(history: readonly TypedAmount[]): Promise<number> {
  const baseCurrency = (await findSettings()).currency;
  const currencies = await accountCurrencies();

  let sum = 0;
  for (const it of history) {
    const amount = await accountAmountInBaseCurrency(it.amount, it.accountId, baseCurrency, currencies);
    switch (it.type) {
      case TransactionType.INCOME:
        sum += amount;
        break;
      case TransactionType.EXPENSE:
        sum += -amount;
        break;
      case TransactionType.TRANSFER:
        sum += 0.0; // TODO: Transfer zero operation
        break;
    }
  }
  return sum;
}

/** Kotlin `calculateCategoryIncome(category, range, accountFilterSet)` */
export async function calculateCategoryIncome(
  categoryId: string,
  range: FromToTimeRange,
  accountFilterSet: ReadonlySet<string> = new Set(),
): Promise<number> {
  const trns = await findByCategoryAndTypeAndBetween(
    categoryId,
    TransactionType.INCOME,
    rangeFrom(range),
    rangeTo(range),
  );
  return sumInBaseCurrency(ofAccounts(trns, accountFilterSet));
}

/** Kotlin `calculateCategoryExpenses(category, range, accountFilterSet)` */
export async function calculateCategoryExpenses(
  categoryId: string,
  range: FromToTimeRange,
  accountFilterSet: ReadonlySet<string> = new Set(),
): Promise<number> {
  const trns = await findByCategoryAndTypeAndBetween(
    categoryId,
    TransactionType.EXPENSE,
    rangeFrom(range),
    rangeTo(range),
  );
  return sumInBaseCurrency(ofAccounts(trns, accountFilterSet));
}

/**
 * Kotlin `calculateCategoryIncome(incomeTransactions, accountFilterSet)` / `calculateCategoryExpenses(…)`: the sum of
 * a given list's amounts of the filtered accounts in the base currency.
 */
export function sumOfAccounts(list: readonly AccountAmount[], accountFilterSet: ReadonlySet<string>): Promise<number> {
  return sumInBaseCurrency(ofAccounts(list, accountFilterSet));
}

// ---------------------------------------------------------------- unspecified (no category)

/** Kotlin `calculateUnspecifiedIncome(range)` */
export async function calculateUnspecifiedIncome(range: FromToTimeRange): Promise<number> {
  return sumInBaseCurrency(
    await findUnspecifiedAndTypeAndBetween(TransactionType.INCOME, rangeFrom(range), rangeTo(range)),
  );
}

/** Kotlin `calculateUnspecifiedExpenses(range)` */
export async function calculateUnspecifiedExpenses(range: FromToTimeRange): Promise<number> {
  return sumInBaseCurrency(
    await findUnspecifiedAndTypeAndBetween(TransactionType.EXPENSE, rangeFrom(range), rangeTo(range)),
  );
}

/** Kotlin `calculateUnspecifiedBalance(range)` */
export async function calculateUnspecifiedBalance(range: FromToTimeRange): Promise<number> {
  return (await calculateUnspecifiedIncome(range)) - (await calculateUnspecifiedExpenses(range));
}

/** Kotlin `historyUnspecified(range)` (before the date dividers): the period's transactions without a category. */
export function historyUnspecified(range: FromToTimeRange): Promise<Transaction[]> {
  return findUnspecifiedAndBetween(rangeFrom(range), rangeTo(range));
}

// ---------------------------------------------------------------- upcoming / overdue

/** Planned payments of a section and their income / expense totals in the base currency. */
export interface CategoryDue {
  readonly trns: readonly Transaction[];
  readonly income: number;
  readonly expenses: number;
}

/**
 * Kotlin `filterUpcomingLegacy`: due today 00:00 (app zone) or later. NOTE: Kotlin's threshold kept the milliseconds of
 * now and was exclusive, so a payment due at 00:00 was overdue or in neither list.
 */
function upcomingOnly(list: readonly Transaction[]): Transaction[] {
  const threshold = startOfToday();
  return list.filter((it) => it.dueDate != null && !it.dueDate.isBefore(threshold));
}

/** Kotlin `filterOverdueLegacy`: due before today 00:00 (app zone) — the past ones. */
function overdueOnly(list: readonly Transaction[]): Transaction[] {
  const threshold = startOfToday();
  return list.filter((it) => it.dueDate != null && it.dueDate.isBefore(threshold));
}

async function due(trns: Transaction[]): Promise<CategoryDue> {
  return {
    trns,
    income: await sumInBaseCurrency(trns.filter((it) => it.type === TransactionType.INCOME)),
    expenses: await sumInBaseCurrency(trns.filter((it) => it.type === TransactionType.EXPENSE)),
  };
}

/** Kotlin `upcomingByCategoryLegacy` + `calculateUpcomingIncomeByCategory` / `…ExpensesByCategory` */
export async function upcomingByCategory(categoryId: string, range: FromToTimeRange): Promise<CategoryDue> {
  return due(upcomingOnly(await findDueBetweenByCategory(upcomingFrom(range), rangeTo(range), categoryId)));
}

/** Kotlin `overdueByCategoryLegacy` + `calculateOverdueIncomeByCategory` / `…ExpensesByCategory` */
export async function overdueByCategory(categoryId: string, range: FromToTimeRange): Promise<CategoryDue> {
  return due(overdueOnly(await findDueBetweenByCategory(rangeFrom(range), overdueTo(range), categoryId)));
}

/** Kotlin `upcomingUnspecifiedLegacy` + `calculateUpcomingIncomeUnspecified` / `…ExpensesUnspecified` */
export async function upcomingUnspecified(range: FromToTimeRange): Promise<CategoryDue> {
  return due(upcomingOnly(await findDueBetweenByCategoryUnspecified(upcomingFrom(range), rangeTo(range))));
}

/** Kotlin `overdueUnspecifiedLegacy` + `calculateOverdueIncomeUnspecified` / `…ExpensesUnspecified` */
export async function overdueUnspecified(range: FromToTimeRange): Promise<CategoryDue> {
  return due(overdueOnly(await findDueBetweenByCategoryUnspecified(rangeFrom(range), overdueTo(range))));
}
