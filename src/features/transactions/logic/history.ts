/**
 * Transaction history grouped by day (Kotlin `HistoryWithDateDivsAct`, `TrnsWithDateDivsAct` +
 * `transactionsWithDateDividers`, `LegacyTrnsWithDateDivsAct`) and the period's transactions of some accounts
 * (`TrnsWithRangeAndAccFiltersAct`).
 *
 * A history is a list of date dividers, each followed by that day's transactions (`TransactionItem`: the rows with
 * their tags, as the screens show them). A divider carries the day's income and expenses in the base currency (planned payments included).
 *
 * Days are sorted newest first. NOTE: Kotlin compared `(seconds of day2 − seconds of day1)` truncated to Int, so days
 * more than ~68 years apart (e.g. 1950 and 2026, or 2026 and 2100) came out in the wrong order.
 *
 * Kotlin quirks kept:
 * - `withDateDividers` groups by the transaction time (date, else due date); `itemsWithDateDividers` by the date
 *   only — transactions without a date are left out;
 * - a transaction whose account doesn't exist adds 0 to its day's totals.
 */
import { type Instant, LocalDate } from '@js-joda/core';
import type { MissingRates } from '@fern/core/money/exchange';
import { epochDays, INSTANT_MAX_SAFE, INSTANT_MIN_SAFE, zone } from '@fern/core/time/clock';
import type { ClosedTimeRange, FromToTimeRange } from '@fern/core/time/period';
import { findTagsByIds } from '@fern/features/tags/logic/tags';
import { findAllBetween } from '../data/transactions';
import { baseCurrencyExchanger, sumInBaseCurrency, type BaseCurrencyExchanger } from './incomeExpense';
import { transactionItem, type HistoryItem, type TransactionItem } from './transactionItem';
import { findTransactionsBetween, TransactionType, transactionTagIds, type Transaction } from './transactionRules';

export type { DateDivider, HistoryItem } from './transactionItem';

/** The domain `time` of a transaction in repository form: its date, else its due date. */
export const trnTime = (t: Transaction): Instant => (t.dateTime ?? t.dueDate)!;

/** `groupBy { date }.filterKeys { it != null }` by epoch day (`epochDays`), newest day first. */
function sortedDateGroups<T>(items: readonly T[], dayOf: (it: T) => number | null): [LocalDate, T[]][] {
  const groups = new Map<number, T[]>();
  for (const it of items) {
    const day = dayOf(it);
    if (day == null) continue;
    const group = groups.get(day);
    if (group === undefined) groups.set(day, [it]);
    else group.push(it);
  }
  return [...groups]
    .sort(([a], [b]) => b - a)
    .map(([day, group]): [LocalDate, T[]] => [LocalDate.ofEpochDay(day), group]);
}

/**
 * Kotlin `TrnsWithDateDivsAct`: transactions in repository form, grouped by their day in the app zone, each day
 * with its totals (amounts without an exchange rate left out, their currencies go into `missing`); the transactions
 * become `TransactionItem`s with the valid tags of `tagIds`.
 */
export async function withDateDividers(
  transactions: readonly Transaction[],
  baseCurrency: string,
  tagIds?: ReadonlyMap<string, readonly string[]>,
  missing?: MissingRates,
): Promise<HistoryItem[]> {
  if (transactions.length === 0) return [];
  const exchangeToBase = baseCurrencyExchanger(baseCurrency, missing);
  // every row's tags in one read (one query per row made long histories slow)
  const tagsById = new Map(
    (await findTagsByIds([...new Set(transactions.flatMap((it) => tagIds?.get(it.id) ?? []))])).map((it) => [
      it.id,
      it,
    ]),
  );
  const tagsOf = (id: string) => (tagIds?.get(id) ?? []).flatMap((tagId) => tagsById.get(tagId) ?? []);
  const out: HistoryItem[] = [];
  // Kotlin's `atZone(…).toLocalDate()`: no clamping, an instant out of the date range throws
  const dayOf = epochDays((instant) => instant.atZone(zone()).toLocalDate());
  for (const [date, group] of sortedDateGroups(transactions, (it) => dayOf(trnTime(it)))) {
    const items = group.map((it): TransactionItem => transactionItem(it, tagsOf(it.id)));
    const income = await sumInBaseCurrency(
      group.filter((it) => it.type === TransactionType.INCOME),
      exchangeToBase,
    );
    const expenses = await sumInBaseCurrency(
      group.filter((it) => it.type === TransactionType.EXPENSE),
      exchangeToBase,
    );
    out.push(
      { _tag: 'TransactionHistoryDateDivider', date, income: income.toNumber(), expenses: expenses.toNumber() },
      ...items,
    );
  }
  return out;
}

/**
 * Kotlin `LegacyTrnsWithDateDivsAct`: transaction items grouped by the day of their date in the app zone. `exchangeToBase`
 * converts an account's amount to the base currency (default: `ExchangeAct`; the deprecated category logic passes
 * its own, see `loadTransactionsScreen`).
 */
export async function itemsWithDateDividers(
  transactions: readonly TransactionItem[],
  baseCurrency: string,
  exchangeToBase: BaseCurrencyExchanger = baseCurrencyExchanger(baseCurrency),
): Promise<HistoryItem[]> {
  if (transactions.length === 0) return [];
  const sum = (list: readonly TransactionItem[]) => sumInBaseCurrency(list, exchangeToBase);
  const out: HistoryItem[] = [];
  const dayOf = epochDays();
  for (const [date, group] of sortedDateGroups(transactions, (it) =>
    it.dateTime != null ? dayOf(it.dateTime) : null,
  )) {
    const income = await sum(group.filter((it) => it.type === TransactionType.INCOME));
    const expenses = await sum(group.filter((it) => it.type === TransactionType.EXPENSE));
    out.push(
      { _tag: 'TransactionHistoryDateDivider', date, income: income.toNumber(), expenses: expenses.toNumber() },
      ...group,
    );
  }
  return out;
}

/** Kotlin `HistoryWithDateDivsAct`: the range's transactions (`findAllBetween`, with their tags) with dividers. */
export async function historyWithDateDividers(
  range: ClosedTimeRange,
  baseCurrency: string,
  missing?: MissingRates,
): Promise<HistoryItem[]> {
  const transactions = await findTransactionsBetween(range.from, range.to);
  return withDateDividers(
    transactions,
    baseCurrency,
    await transactionTagIds(transactions.map((it) => it.id)),
    missing,
  );
}

/**
 * Kotlin `TrnsWithRangeAndAccFiltersAct`: the table rows dated in `range` (no repository rules: invalid rows
 * included), as `TransactionItem`s (without tags), from or to one of `accountIds`. Newest first.
 */
export async function transactionsOfAccounts(
  range: FromToTimeRange,
  accountIds: ReadonlySet<string>,
): Promise<TransactionItem[]> {
  const rows = await findAllBetween(range.from ?? INSTANT_MIN_SAFE, range.to ?? INSTANT_MAX_SAFE);
  return rows
    .map((it) => transactionItem(it))
    .filter((it) => accountIds.has(it.accountId) || (it.toAccountId != null && accountIds.has(it.toAccountId)));
}
