/**
 * The report (Kotlin `ReportViewModel.setFilter` / `filterTransactions`): the transactions matching a filter, their
 * history with date dividers, income/expense totals, balance and the upcoming/overdue planned payments among them.
 *
 * Ported: the filter (tags, type, period, accounts, categories, amount in the base currency, keywords) over the
 * transactions as the repository returned them (`transactionRules`), the upcoming/overdue split and the balance.
 * Amounts in the base currency: `exchange`; history: `withDateDividers`; totals: `calcTrnsIncomeExpense`.
 */
import type { Instant } from '@js-joda/core';
import { Money } from '@fern/core/money/decimal';
import {
  exchange,
  missingCurrencies,
  recordMissingRate,
  type MissingRates,
  newRateCache,
} from '@fern/core/money/exchange';
import type { Account } from '@fern/features/accounts/data/accounts';
import { findByAllAssociatedIdForTagId } from '@fern/features/tags/data/tags';
import {
  findByIdsChunked as findTransactionRowsByIds,
  type Transaction as TransactionRow,
  TransactionType,
} from '@fern/features/transactions/data/transactions';
import {
  allTransactionTagIds,
  findTransactionsByIds,
  findTransactionsWithTimeBetween,
  transactionTagIds,
  type Transaction,
} from '@fern/features/transactions/logic/transactionRules';
import { withDateDividers, type HistoryItem } from '@fern/features/transactions/logic/history';
import { transactionItem, type TransactionItem } from '@fern/features/transactions/logic/transactionItem';
import {
  calcTrnsIncomeExpense,
  ZERO_INCOME_EXPENSE,
  type IncomeExpenseTransferPair,
} from '@fern/features/transactions/logic/incomeExpense';
import { toLowerCaseLocal } from '@fern/core/text';
import { accountCurrencies } from '@fern/features/exchange-rates/logic/exchangeRates';
import type { ReportFilter } from './reportFilter';
import { nowInstant } from '@fern/core/time/clock';
import {
  type FromToTimeRange,
  isDueOverdue,
  isDueUpcoming,
  rangeContains,
  rangeFrom,
  rangeTo,
} from '@fern/core/time/period';

export type { IncomeExpenseTransferPair };

export interface ReportQuery {
  readonly filter: ReportFilter;
  readonly baseCurrency: string;
  /** id of the screen's "Unspecified" pseudo category: selecting it matches transactions without a category */
  readonly unspecifiedCategoryId: string;
  /** `filter.period` as a range (`toRange` with the start day of month); null matches nothing */
  readonly range: FromToTimeRange | null;
}

export interface Report {
  readonly history: readonly HistoryItem[];
  /** totals of all matching transactions (income/expense shown with or without transfers, see `reportIncome`) */
  readonly incomeExpense: IncomeExpenseTransferPair;
  readonly balance: number;
  readonly upcoming: readonly TransactionItem[];
  readonly upcomingIncomeExpense: IncomeExpenseTransferPair;
  readonly overdue: readonly TransactionItem[];
  readonly overdueIncomeExpense: IncomeExpenseTransferPair;
  /** every matching transaction (pie chart input) */
  readonly transactions: readonly TransactionItem[];
  /** the filter's accounts (Kotlin replaces the screen's account list with them) */
  readonly accounts: readonly Account[];
  readonly accountIdFilters: readonly string[];
  /** currencies left out of the totals (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

/** The report of nothing (Kotlin `OnFilter(null)`): zero totals, no transactions. */
export const EMPTY_TOTALS = ZERO_INCOME_EXPENSE;

const containsLowercase = (text: string, keyword: string): boolean =>
  toLowerCaseLocal(text).includes(toLowerCaseLocal(keyword));

/** Ids of the transactions tagged with any of `tagIds`, de-duplicated in association order. */
async function taggedTransactionIds(tagIds: readonly string[]): Promise<string[]> {
  const associations = await findByAllAssociatedIdForTagId(tagIds);
  return Array.from(new Set(Array.from(associations.values()).flatMap((list) => list.map((it) => it.associatedId))));
}

/** The domain `time` of a transaction in repository form: its date, else its due date. */
const timeOf = (trn: Transaction): Instant => (trn.dateTime ?? trn.dueDate)!;

function trnAccountMatches(trn: Transaction, accountIds: ReadonlySet<string>): boolean {
  if (trn.type === TransactionType.TRANSFER) {
    // transfers out or in
    return accountIds.has(trn.accountId) || (trn.toAccountId != null && accountIds.has(trn.toAccountId));
  }
  return accountIds.has(trn.accountId);
}

function matchesKeyword(trn: Transaction, keywords: readonly string[]): boolean {
  const texts = [trn.title, trn.description];
  return texts.some((text) => text != null && keywords.some((keyword) => containsLowercase(text, keyword)));
}

/** The matching transactions and the tag ids the repository read attached to them. */
interface Matching {
  readonly transactions: Transaction[];
  readonly tagIds: ReadonlyMap<string, readonly string[]>;
}

async function matchingTransactions(query: ReportQuery, missing?: MissingRates): Promise<Matching> {
  const { filter, baseCurrency, unspecifiedCategoryId, range } = query;

  const accountIds = new Set(filter.accounts.map((it) => it.id));
  const categoryIds = new Set(filter.categories.map((it) => (it.id === unspecifiedCategoryId ? null : it.id)));

  let transactions: Transaction[];
  let tagIds: ReadonlyMap<string, readonly string[]>;
  if (filter.includedTags.length !== 0) {
    // Kotlin `findByIds` (with the tags of the valid tags)
    const ids = await taggedTransactionIds(filter.includedTags);
    transactions = await findTransactionsByIds(ids);
    tagIds = await transactionTagIds(ids);
  } else {
    // Kotlin `findAll` (with the tag ids of every association), the period in SQL instead of in memory
    transactions = range != null ? await findTransactionsWithTimeBetween(rangeFrom(range), rangeTo(range)) : [];
    tagIds = await allTransactionTagIds();
  }
  // Kotlin loads the excluded-tag transactions to get their ids; only ids of loaded transactions can match anyway
  const excludedIds = new Set(filter.excludedTags.length !== 0 ? await taggedTransactionIds(filter.excludedTags) : []);

  const candidates = transactions.filter(
    (it) =>
      !excludedIds.has(it.id) &&
      filter.trnTypes.includes(it.type) &&
      range != null &&
      // NOTE: both ends included, like Home / the history (Kotlin `includes` left out a transaction exactly at the
      // period's start, e.g. a CSV date at 00:00 on the 1st)
      rangeContains(range, timeOf(it)) &&
      trnAccountMatches(it, accountIds) &&
      (categoryIds.has(it.categoryId) || it.type === TransactionType.TRANSFER),
  );

  // amount, converted to the base currency (no amount limits → nothing to convert); an amount that can't be
  // converted (no exchange rate) can't be compared: the transaction is left out of the report and its currency noted
  // (Kotlin compared it as 0)
  let byAmount = candidates;
  if (filter.minAmount != null || filter.maxAmount != null) {
    byAmount = [];
    const rates = newRateCache();
    // every account's currency: a transfer to a selected account may come from one that isn't selected (looked up
    // among the selected accounts, its amount was taken for the base currency and the screen and the export disagreed)
    const currencies = await accountCurrencies();
    for (const it of candidates) {
      const data = {
        baseCurrency,
        // Kotlin `trnCurrency`: the account's currency, else the base currency
        fromCurrency: currencies.get(it.accountId) ?? baseCurrency,
      };
      const exchanged = it.amount === 0 ? Money.ZERO : await exchange(data, Money.of(it.amount), rates);
      if (exchanged == null) {
        await recordMissingRate(missing, data, it.amount, rates);
        continue;
      }
      const amount = exchanged.toNumber();
      if (
        (filter.minAmount == null || amount >= filter.minAmount) &&
        (filter.maxAmount == null || amount <= filter.maxAmount)
      ) {
        byAmount.push(it);
      }
    }
  }

  return {
    transactions: byAmount
      .filter((it) => filter.includeKeywords.length === 0 || matchesKeyword(it, filter.includeKeywords))
      .filter((it) => filter.excludeKeywords.length === 0 || !matchesKeyword(it, filter.excludeKeywords)),
    tagIds,
  };
}

/** The transactions (repository form) matching the filter (Kotlin `filterTransactions`), in repository order. */
export async function filterReportTransactions(query: ReportQuery): Promise<Transaction[]> {
  return (await matchingTransactions(query)).transactions;
}

/** The matching transactions as table rows, in the same order (the CSV export's input). */
export async function filterReportTransactionRows(query: ReportQuery): Promise<TransactionRow[]> {
  const matching = await filterReportTransactions(query);
  const rows = new Map((await findTransactionRowsByIds(matching.map((it) => it.id))).map((it) => [it.id, it]));
  return matching.flatMap((it) => rows.get(it.id) ?? []);
}

const byTime = (a: Transaction, b: Transaction): number => timeOf(a).compareTo(timeOf(b));

/** Builds the report for a valid filter (Kotlin `setFilter`). */
export async function buildReport(query: ReportQuery, now: Instant = nowInstant()): Promise<Report> {
  const { filter, baseCurrency } = query;
  const accounts = filter.accounts;
  const missing: MissingRates = new Set();
  const { transactions, tagIds } = await matchingTransactions(query, missing);
  const history = [...transactions].sort((a, b) => byTime(b, a));

  const historyWithDividers = await withDateDividers(history, baseCurrency, tagIds, missing);
  const totals = await calcTrnsIncomeExpense(history, accounts, baseCurrency, missing);

  // by day like every screen (`isDueUpcoming`): due today or later / before today. NOTE: Kotlin split at the moment
  // now (comparing the device-local due time with the UTC wall clock), so a payment due earlier today was overdue here
  // but upcoming on Home
  const settled = (it: Transaction) => it.dateTime != null;
  const upcoming = transactions.filter((it) => !settled(it) && isDueUpcoming(timeOf(it), now)).sort(byTime);
  const overdue = transactions
    .filter((it) => !settled(it) && isDueOverdue(timeOf(it), now))
    .sort((a, b) => byTime(b, a));

  const items = (list: readonly Transaction[]) => list.map((it) => transactionItem(it));
  return {
    history: historyWithDividers,
    incomeExpense: totals,
    balance: totals.income.plus(totals.transferIncome).minus(totals.expense).minus(totals.transferExpense).toNumber(),
    upcoming: items(upcoming),
    // the sections show income / expenses only: their transfers without a rate aren't reported
    upcomingIncomeExpense: await calcTrnsIncomeExpense(upcoming, accounts, baseCurrency, missing, undefined),
    overdue: items(overdue),
    overdueIncomeExpense: await calcTrnsIncomeExpense(overdue, accounts, baseCurrency, missing, undefined),
    transactions: items(transactions),
    accounts,
    accountIdFilters: accounts.map((it) => it.id),
    missingCurrencies: missingCurrencies(missing),
  };
}

/** Income and expenses as shown: with the transfers in/out when "transfers as income/expense" is on. */
export function reportIncomeExpenses(
  totals: IncomeExpenseTransferPair,
  transfersAsIncomeExpense: boolean,
): { readonly income: number; readonly expenses: number } {
  return {
    income: totals.income.toNumber() + (transfersAsIncomeExpense ? totals.transferIncome.toNumber() : 0),
    expenses: totals.expense.toNumber() + (transfersAsIncomeExpense ? totals.transferExpense.toNumber() : 0),
  };
}
