/**
 * The report (Kotlin `ReportViewModel.setFilter` / `filterTransactions`): the transactions matching a filter, their
 * history with date dividers, income/expense totals, balance and the upcoming/overdue planned payments among them.
 *
 * Ported: the filter (tags, type, period, accounts, categories, amount in the base currency, keywords) over the
 * transactions as the repository returned them (`transactionRules`), the upcoming/overdue split and the balance.
 * Shared legacy logic via `runLegacy`: `ExchangeAct`, `TrnsWithDateDivsAct`, `CalcTrnsIncomeExpenseAct`.
 */
import { type Instant, LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core';
import * as Option from 'effect/Option';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { runLegacy } from '@ivy/core/legacy';
import { toDomainTransactions, toLegacyTransaction } from '@ivy/data/repository/tableModels';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { findByAllAssociatedIdForTagId } from '@ivy/features/tags/data/tags';
import {
  findAll as findAllTransactionRows,
  type Transaction as TransactionRow,
} from '@ivy/features/transactions/data/transactions';
import {
  allTransactionTagIds,
  findAllTransactions,
  findTransactionsByIds,
  transactionTagIds,
  type Transaction,
} from '@ivy/features/transactions/logic/transactionRules';
import { toBigDecimal } from '@ivy/java/math';
import { type FromToTimeRange, includes } from '@ivy/legacy/data/model/FromToTimeRange';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { CalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { IncomeExpenseTransferPair } from '@ivy/wallet/domain/pure/data/IncomeExpenseTransferPair';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { orZero } from '@ivy/wallet/domain/pure/util/Utils';
import { legacyService } from './legacy';
import type { ReportFilter } from './reportFilter';

export interface ReportQuery {
  readonly filter: ReportFilter;
  readonly baseCurrency: string;
  /** accounts that give the transactions' currencies for the amount filter */
  readonly accounts: readonly Account[];
  /** id of the screen's "Unspecified" pseudo category: selecting it matches transactions without a category */
  readonly unspecifiedCategoryId: string;
  /** `filter.period` as a range (`toRange` with the start day of month); null matches nothing */
  readonly range: FromToTimeRange | null;
}

export interface Report {
  readonly history: readonly TransactionHistoryItem[];
  /** totals of all matching transactions (income/expense shown with or without transfers, see `reportIncome`) */
  readonly incomeExpense: IncomeExpenseTransferPair;
  readonly balance: number;
  readonly upcoming: readonly LegacyTransaction[];
  readonly upcomingIncomeExpense: IncomeExpenseTransferPair;
  readonly overdue: readonly LegacyTransaction[];
  readonly overdueIncomeExpense: IncomeExpenseTransferPair;
  /** every matching transaction (pie chart input) */
  readonly transactions: readonly LegacyTransaction[];
  /** the filter's accounts (Kotlin replaces the screen's account list with them) */
  readonly accounts: readonly Account[];
  readonly accountIdFilters: readonly string[];
}

/** The report of nothing (Kotlin `OnFilter(null)`): zero totals, no transactions. */
export const EMPTY_TOTALS = IncomeExpenseTransferPair.zero();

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

async function matchingTransactions(query: ReportQuery): Promise<Matching> {
  const { filter, baseCurrency, accounts, unspecifiedCategoryId, range } = query;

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
    // Kotlin `findAll` (with the tag ids of every association)
    transactions = await findAllTransactions();
    tagIds = await allTransactionTagIds();
  }
  // Kotlin loads the excluded-tag transactions to get their ids; only ids of loaded transactions can match anyway
  const excludedIds = new Set(filter.excludedTags.length !== 0 ? await taggedTransactionIds(filter.excludedTags) : []);

  const candidates = transactions.filter(
    (it) =>
      !excludedIds.has(it.id) &&
      filter.trnTypes.includes(it.type) &&
      range != null &&
      includes(range, timeOf(it)) &&
      trnAccountMatches(it, accountIds) &&
      (categoryIds.has(it.categoryId) || it.type === TransactionType.TRANSFER),
  );

  // amount, converted to the base currency (no amount limits → nothing to convert)
  let byAmount = candidates;
  if (filter.minAmount != null || filter.maxAmount != null) {
    const exchangeAct = await legacyService(ExchangeAct.Tag);
    byAmount = [];
    for (const it of candidates) {
      const amount = orZero(
        await runLegacy(
          exchangeAct.invoke(
            ExchangeAct.Input({
              // Kotlin `trnCurrency`: the account's currency, else the base currency
              data: ExchangeData({
                baseCurrency,
                fromCurrency: Option.fromNullishOr(
                  accounts.find((acc) => acc.id === it.accountId)?.currency ?? baseCurrency,
                ),
              }),
              amount: toBigDecimal(it.amount),
            }),
          ),
        ),
      ).toDouble();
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
  const rows = new Map((await findAllTransactionRows()).map((it) => [it.id, it]));
  return matching.flatMap((it) => rows.get(it.id) ?? []);
}

async function incomeExpense(
  transactions: readonly Transaction[],
  tagIds: ReadonlyMap<string, readonly string[]>,
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const act = await legacyService(CalcTrnsIncomeExpenseAct.Tag);
  const domain = await toDomainTransactions(transactions, tagIds);
  return runLegacy(act.invoke(CalcTrnsIncomeExpenseAct.Input({ transactions: domain, accounts, baseCurrency })));
}

const byTime = (a: Transaction, b: Transaction): number => timeOf(a).compareTo(timeOf(b));

/** Builds the report for a valid filter (Kotlin `setFilter`). `now` = the current UTC date-time. */
export async function buildReport(
  query: ReportQuery,
  now: LocalDateTime = LocalDateTime.now(ZoneOffset.UTC),
): Promise<Report> {
  const { filter, baseCurrency } = query;
  const accounts = filter.accounts;
  const { transactions, tagIds } = await matchingTransactions({ ...query, accounts });
  const history = [...transactions].sort((a, b) => byTime(b, a));

  const dateDivsAct = await legacyService(TrnsWithDateDivsAct.Tag);
  const historyWithDividers = await runLegacy(
    dateDivsAct.invoke(
      TrnsWithDateDivsAct.Input({ baseCurrency, transactions: await toDomainTransactions(history, tagIds) }),
    ),
  );
  const totals = await incomeExpense(history, tagIds, accounts, baseCurrency);

  // Kotlin compares the time in the device zone with "now" in UTC
  const settled = (it: Transaction) => it.dateTime != null;
  const localTime = (it: Transaction) => timeOf(it).atZone(ZoneId.systemDefault()).toLocalDateTime();
  const upcoming = transactions.filter((it) => !settled(it) && localTime(it).isAfter(now)).sort(byTime);
  const overdue = transactions.filter((it) => !settled(it) && localTime(it).isBefore(now)).sort((a, b) => byTime(b, a));

  const legacy = (list: readonly Transaction[]) => list.map((it) => toLegacyTransaction(it));
  return {
    history: historyWithDividers,
    incomeExpense: totals,
    balance: totals.income.plus(totals.transferIncome).minus(totals.expense).minus(totals.transferExpense).toDouble(),
    upcoming: legacy(upcoming),
    upcomingIncomeExpense: await incomeExpense(upcoming, tagIds, accounts, baseCurrency),
    overdue: legacy(overdue),
    overdueIncomeExpense: await incomeExpense(overdue, tagIds, accounts, baseCurrency),
    transactions: legacy(transactions),
    accounts,
    accountIdFilters: accounts.map((it) => it.id),
  };
}

/** Income and expenses as shown: with the transfers in/out when "transfers as income/expense" is on. */
export function reportIncomeExpenses(
  totals: IncomeExpenseTransferPair,
  transfersAsIncomeExpense: boolean,
): { readonly income: number; readonly expenses: number } {
  return {
    income: totals.income.toDouble() + (transfersAsIncomeExpense ? totals.transferIncome.toDouble() : 0),
    expenses: totals.expense.toDouble() + (transfersAsIncomeExpense ? totals.transferExpense.toDouble() : 0),
  };
}
