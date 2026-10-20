/**
 * The report (Kotlin `ReportViewModel.setFilter` / `filterTransactions`): the transactions matching a filter, their
 * history with date dividers, income/expense totals, balance and the upcoming/overdue planned payments among them.
 *
 * Ported: the filter (tags, type, period, accounts, categories, amount in the base currency, keywords), the
 * upcoming/overdue split and the balance. Shared legacy logic via `runLegacy`: `TransactionRepository` (domain
 * transactions), `ExchangeAct`, `TrnsWithDateDivsAct`, `CalcTrnsIncomeExpenseAct`, `TransactionMapper` (→ legacy).
 */
import { LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { runLegacy } from '@ivy/core/legacy';
import { type Transaction, TransactionId } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { getTransactionType, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import { findByAllAssociatedIdForTagId } from '@ivy/features/tags/data/tags';
import {
  findAll as findAllTransactionRows,
  type Transaction as TransactionRow,
} from '@ivy/features/transactions/data/transactions';
import { type FromToTimeRange, includes } from '@ivy/legacy/data/model/FromToTimeRange';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { CalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { IncomeExpenseTransferPair } from '@ivy/wallet/domain/pure/data/IncomeExpenseTransferPair';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { trnCurrency } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';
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
async function taggedTransactionIds(tagIds: readonly { readonly value: string }[]): Promise<string[]> {
  const associations = await findByAllAssociatedIdForTagId(tagIds.map((it) => it.value));
  return Array.from(new Set(Array.from(associations.values()).flatMap((list) => list.map((it) => it.associatedId))));
}

function trnAccountMatches(trn: Transaction, accountIds: ReadonlySet<string>): boolean {
  switch (trn._tag) {
    case 'Transfer':
      // transfers out or in
      return accountIds.has(trn.fromAccount.value) || accountIds.has(trn.toAccount.value);
    case 'Expense':
    case 'Income':
      return accountIds.has(trn.account.value);
  }
}

function matchesKeyword(trn: Transaction, keywords: readonly string[]): boolean {
  const texts = [trn.title?.value, trn.description?.value];
  return texts.some((text) => text != null && keywords.some((keyword) => containsLowercase(text, keyword)));
}

/** The domain transactions matching the filter (Kotlin `filterTransactions`), in repository order. */
export async function filterReportTransactions(query: ReportQuery): Promise<Transaction[]> {
  const { filter, baseCurrency, accounts, unspecifiedCategoryId, range } = query;
  const repository = await legacyService(TransactionRepository.Tag);

  const accountIds = new Set(filter.accounts.map((it) => it.id));
  const categoryIds = new Set(
    filter.categories.map((it) => (it.id.value === unspecifiedCategoryId ? null : it.id.value)),
  );

  const transactions =
    filter.includedTags.length !== 0
      ? await runLegacy(repository.findByIds((await taggedTransactionIds(filter.includedTags)).map(TransactionId)))
      : await runLegacy(repository.findAll());
  // Kotlin loads the excluded-tag transactions to get their ids; only ids of loaded transactions can match anyway
  const excludedIds = new Set(filter.excludedTags.length !== 0 ? await taggedTransactionIds(filter.excludedTags) : []);

  const candidates = transactions.filter(
    (it) =>
      !excludedIds.has(it.id.value) &&
      filter.trnTypes.includes(getTransactionType(it)) &&
      range != null &&
      includes(range, it.time) &&
      trnAccountMatches(it, accountIds) &&
      (categoryIds.has(it.category?.value ?? null) || getTransactionType(it) === TransactionType.TRANSFER),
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
              data: ExchangeData({ baseCurrency, fromCurrency: trnCurrency(it, accounts, baseCurrency) }),
              amount: getValue(it),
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

  return byAmount
    .filter((it) => filter.includeKeywords.length === 0 || matchesKeyword(it, filter.includeKeywords))
    .filter((it) => filter.excludeKeywords.length === 0 || !matchesKeyword(it, filter.excludeKeywords));
}

/** The matching transactions as table rows, in the same order (the CSV export's input). */
export async function filterReportTransactionRows(query: ReportQuery): Promise<TransactionRow[]> {
  const matching = await filterReportTransactions(query);
  const rows = new Map((await findAllTransactionRows()).map((it) => [it.id, it]));
  return matching.flatMap((it) => rows.get(it.id.value) ?? []);
}

async function incomeExpense(
  transactions: readonly Transaction[],
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const act = await legacyService(CalcTrnsIncomeExpenseAct.Tag);
  return runLegacy(act.invoke(CalcTrnsIncomeExpenseAct.Input({ transactions, accounts, baseCurrency })));
}

const byTime = (a: Transaction, b: Transaction): number => a.time.compareTo(b.time);

/** Builds the report for a valid filter (Kotlin `setFilter`). `now` = the current UTC date-time. */
export async function buildReport(
  query: ReportQuery,
  now: LocalDateTime = LocalDateTime.now(ZoneOffset.UTC),
): Promise<Report> {
  const { filter, baseCurrency } = query;
  const accounts = filter.accounts;
  const transactions = await filterReportTransactions({ ...query, accounts });
  const history = [...transactions].sort((a, b) => byTime(b, a));

  const dateDivsAct = await legacyService(TrnsWithDateDivsAct.Tag);
  const mapper = await legacyService(TransactionMapper.Tag);
  const historyWithDividers = await runLegacy(
    dateDivsAct.invoke(TrnsWithDateDivsAct.Input({ baseCurrency, transactions: history })),
  );
  const totals = await incomeExpense(history, accounts, baseCurrency);

  // Kotlin compares the time in the device zone with "now" in UTC
  const localTime = (it: Transaction) => it.time.atZone(ZoneId.systemDefault()).toLocalDateTime();
  const upcoming = transactions.filter((it) => !it.settled && localTime(it).isAfter(now)).sort(byTime);
  const overdue = transactions.filter((it) => !it.settled && localTime(it).isBefore(now)).sort((a, b) => byTime(b, a));

  const legacy = (list: readonly Transaction[]) => list.map((it) => toLegacy(it, mapper));
  return {
    history: historyWithDividers,
    incomeExpense: totals,
    balance: totals.income.plus(totals.transferIncome).minus(totals.expense).minus(totals.transferExpense).toDouble(),
    upcoming: legacy(upcoming),
    upcomingIncomeExpense: await incomeExpense(upcoming, accounts, baseCurrency),
    overdue: legacy(overdue),
    overdueIncomeExpense: await incomeExpense(overdue, accounts, baseCurrency),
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
