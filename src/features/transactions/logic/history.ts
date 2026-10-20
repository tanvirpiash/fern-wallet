/**
 * Transaction history grouped by day (Kotlin `HistoryWithDateDivsAct`, `TrnsWithDateDivsAct` +
 * `transactionsWithDateDividers`, `LegacyTrnsWithDateDivsAct`) and the period's transactions of some accounts
 * (`TrnsWithRangeAndAccFiltersAct`).
 *
 * A history is a list of date dividers, each followed by that day's transactions (the legacy `Transaction` model the
 * screens show). A divider carries the day's income and expenses in the base currency (planned payments included).
 *
 * Kotlin quirks kept:
 * - days are sorted newest first by `(seconds of day2 − seconds of day1)` truncated to Int (`TreeMap` comparator);
 *   days that compare equal after the truncation (≈ 68 years apart) collapse into one group (the later one's list);
 * - `withDateDividers` groups by the transaction time (date, else due date); `legacyWithDateDividers` by the date
 *   only — transactions without a date are left out;
 * - a transaction whose account doesn't exist adds 0 to its day's totals.
 */
import { type Instant, type LocalDate, ZoneOffset } from '@js-joda/core';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { Money } from '@ivy/core/money/decimal';
import { INSTANT_MAX_SAFE, INSTANT_MIN_SAFE, toLocalDate, zone } from '@ivy/core/time/clock';
import type { ClosedTimeRange, FromToTimeRange } from '@ivy/core/time/period';
import { toLegacyTag, toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { findTagsByIds } from '@ivy/features/tags/logic/tags';
import { toImmutableList } from '@ivy/kotlin/collections';
import { findAllBetween } from '../data/transactions';
import { baseCurrencyExchanger, legacyAmount, sumInBaseCurrency } from './incomeExpense';
import { findTransactionsBetween, TransactionType, transactionTagIds, type Transaction } from './transactionRules';

/** A day header of the history (`TransactionHistoryDateDivider`): the day's income / expenses, base currency. */
export interface DateDivider {
  readonly _tag: 'TransactionHistoryDateDivider';
  readonly date: LocalDate;
  readonly income: number;
  readonly expenses: number;
}

export type HistoryItem = DateDivider | LegacyTransaction;

/** The domain `time` of a transaction in repository form: its date, else its due date. */
export const trnTime = (t: Transaction): Instant => (t.dateTime ?? t.dueDate)!;

/** `groupBy { date }.filterKeys { it != null }.toSortedMap(comparator)` — see the quirks above. */
function sortedDateGroups<T>(items: readonly T[], dateOf: (it: T) => LocalDate | null): [LocalDate, T[]][] {
  const groups = new Map<string, [LocalDate | null, T[]]>();
  for (const it of items) {
    const date = dateOf(it);
    const key = date == null ? 'null' : date.toString();
    let group = groups.get(key);
    if (group === undefined) {
      group = [date, []];
      groups.set(key, group);
    }
    group[1].push(it);
  }
  const seconds = (date: LocalDate) => date.atStartOfDay().toEpochSecond(ZoneOffset.UTC);
  const compare = (date1: LocalDate, date2: LocalDate): number => (seconds(date2) - seconds(date1)) | 0;
  const sorted: [LocalDate, T[]][] = [];
  for (const [date, list] of groups.values()) {
    if (date == null) continue;
    // TreeMap.put: binary search; an equal key keeps its key and takes the new value
    let lo = 0;
    let hi = sorted.length;
    let replaced = false;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const c = compare(date, sorted[mid][0]);
      if (c < 0) hi = mid;
      else if (c > 0) lo = mid + 1;
      else {
        sorted[mid] = [sorted[mid][0], list];
        replaced = true;
        break;
      }
    }
    if (!replaced) sorted.splice(lo, 0, [date, list]);
  }
  return sorted;
}

/**
 * Kotlin `TrnsWithDateDivsAct`: transactions in repository form, grouped by their local day (device zone), each day
 * with its totals; the transactions become legacy `Transaction`s with the valid tags of `tagIds`.
 */
export async function withDateDividers(
  transactions: readonly Transaction[],
  baseCurrency: string,
  tagIds?: ReadonlyMap<string, readonly string[]>,
): Promise<HistoryItem[]> {
  if (transactions.length === 0) return [];
  const exchangeToBase = baseCurrencyExchanger(baseCurrency);
  const out: HistoryItem[] = [];
  for (const [date, group] of sortedDateGroups(transactions, (it) => trnTime(it).atZone(zone()).toLocalDate())) {
    const items: LegacyTransaction[] = [];
    for (const it of group) {
      const tags = await findTagsByIds(tagIds?.get(it.id) ?? []);
      items.push(toLegacyTransaction(it, toImmutableList(tags.map(toLegacyTag))));
    }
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
 * Kotlin `LegacyTrnsWithDateDivsAct`: legacy `Transaction`s grouped by the local day of their date. `exchangeToBase`
 * converts an account's amount to the base currency (default: `ExchangeAct`; the deprecated category logic passes
 * its own, see `loadTransactionsScreen`).
 */
export async function legacyWithDateDividers(
  transactions: readonly LegacyTransaction[],
  baseCurrency: string,
  exchangeToBase: (accountId: string, amount: Money) => Promise<Money> = baseCurrencyExchanger(baseCurrency),
): Promise<HistoryItem[]> {
  if (transactions.length === 0) return [];
  const sum = async (list: readonly LegacyTransaction[]) => {
    let total = Money.ZERO;
    for (const it of list) total = total.plus(await exchangeToBase(it.accountId, legacyAmount(it.amount)));
    return total;
  };
  const out: HistoryItem[] = [];
  for (const [date, group] of sortedDateGroups(transactions, (it) =>
    it.dateTime != null ? toLocalDate(it.dateTime) : null,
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
export async function historyWithDateDividers(range: ClosedTimeRange, baseCurrency: string): Promise<HistoryItem[]> {
  const transactions = await findTransactionsBetween(range.from, range.to);
  return withDateDividers(transactions, baseCurrency, await transactionTagIds(transactions.map((it) => it.id)));
}

/**
 * Kotlin `TrnsWithRangeAndAccFiltersAct`: the table rows dated in `range` (no repository rules: invalid rows
 * included), as legacy `Transaction`s, from or to one of `accountIds`. Newest first.
 */
export async function transactionsOfAccounts(
  range: FromToTimeRange,
  accountIds: ReadonlySet<string>,
): Promise<LegacyTransaction[]> {
  const rows = await findAllBetween(range.from ?? INSTANT_MIN_SAFE, range.to ?? INSTANT_MAX_SAFE);
  return rows
    .map((it) => toLegacyTransaction(it))
    .filter((it) => accountIds.has(it.accountId) || (it.toAccountId != null && accountIds.has(it.toAccountId)));
}
