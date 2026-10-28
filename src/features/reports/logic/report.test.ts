/**
 * Characterization of the report (Kotlin `ReportViewModel.filterTransactions` / `setFilter`) on an in-memory DB, with
 * the plain domain functions (exchange, history, income / expense).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as categories from '@fern/features/categories/data/categories';
import type { Category } from '@fern/features/categories/data/categories';
import { saveRate } from '@fern/features/exchange-rates/data/exchangeRates';
import * as tags from '@fern/features/tags/data/tags';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TimePeriod, FromToTimeRange } from '@fern/core/time/period';
import type { Account } from '@fern/features/accounts/data/accounts';
import { loadCategories, loadAccounts, searchTags } from './reportData';
import {
  buildReport,
  filterReportTransactionRows,
  filterReportTransactions,
  reportIncomeExpenses,
  type ReportQuery,
} from './report';
import { type ReportFilter, validate } from './reportFilter';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (d: string) => Instant.parse(`${d}T12:00:00Z`);

const USD_ACC = id(1);
const EUR_ACC = id(2);
const HIDDEN_ACC = id(3);
const GBP_ACC = id(4);
const FOOD = id(11);
const SALARY = id(12);
const TAG_A = id(21);
const TAG_B = id(22);
const UNSPECIFIED: Category = {
  name: 'Unspecified',
  color: 0,
  icon: null,
  orderNum: 0,
  isSynced: false,
  isDeleted: false,
  id: id(99),
};

const account = (accId: string, name: string, currency: string, orderNum: number): accounts.Account => ({
  name,
  currency,
  color: 0,
  icon: null,
  orderNum,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id: accId,
});

const trn = (n: number, p: Partial<transactions.Transaction>): transactions.Transaction => ({
  accountId: USD_ACC,
  type: EXPENSE,
  amount: 10,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: null,
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: null,
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id: id(100 + n),
  ...p,
});

const T = (n: number) => id(100 + n);

let allAccounts: readonly Account[];
let food: Category;
let salary: Category;

beforeAll(async () => {
  await openInMemoryDatabase();
  await accounts.saveMany([
    account(USD_ACC, 'Cash', 'USD', 0),
    account(EUR_ACC, 'Euro', 'EUR', 1),
    account(HIDDEN_ACC, 'Other', 'USD', 2),
  ]);
  await categories.saveMany([
    { name: 'Food', color: 1, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: FOOD },
    { name: 'Salary', color: 2, icon: null, orderNum: 1, isSynced: false, isDeleted: false, id: SALARY },
  ]);
  // 1 USD = 0.5 EUR
  await saveRate({ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false });
  await transactions.saveMany([
    trn(1, { amount: 20, categoryId: FOOD, dateTime: day('2024-01-05'), title: 'Coffee Shop' }),
    trn(2, { type: INCOME, amount: 1000, categoryId: SALARY, dateTime: day('2024-01-02'), description: 'January pay' }),
    trn(3, { accountId: EUR_ACC, amount: 10, dateTime: day('2024-01-06'), title: 'Snacks' }),
    trn(4, { type: TRANSFER, amount: 50, toAccountId: EUR_ACC, toAmount: 25, dateTime: day('2024-01-07') }),
    trn(5, { accountId: HIDDEN_ACC, amount: 5, categoryId: FOOD, dateTime: day('2024-01-08') }),
    trn(6, { amount: 30, categoryId: FOOD, dateTime: day('2024-02-03') }),
    trn(7, { amount: 40, categoryId: FOOD, dueDate: day('2024-01-10') }),
    trn(8, { type: INCOME, amount: 70, categoryId: SALARY, dueDate: day('2024-01-25') }),
  ]);
  const at = Instant.parse('2024-01-01T00:00:00Z');
  await tags.saveMany([
    {
      id: TAG_A,
      name: 'work',
      description: null,
      color: 0,
      icon: null,
      orderNum: 0,
      dateTime: at,
      isDeleted: false,
      lastSyncedTime: at,
    },
    {
      id: TAG_B,
      name: 'trip',
      description: null,
      color: 0,
      icon: null,
      orderNum: 1,
      dateTime: at,
      isDeleted: false,
      lastSyncedTime: at,
    },
  ]);
  await tags.saveAssociations([
    { tagId: TAG_A, associatedId: T(1), lastSyncedTime: at, isDeleted: false },
    { tagId: TAG_A, associatedId: T(3), lastSyncedTime: at, isDeleted: false },
    { tagId: TAG_B, associatedId: T(3), lastSyncedTime: at, isDeleted: false },
  ]);

  allAccounts = await loadAccounts();
  const cats = await loadCategories();
  food = cats.find((it) => it.id === FOOD)!;
  salary = cats.find((it) => it.id === SALARY)!;
});

afterAll(() => closeInMemoryDatabase());

function query(patch: Partial<ReportFilter> = {}): ReportQuery {
  const filter: ReportFilter = {
    trnTypes: [INCOME, EXPENSE, TRANSFER],
    period: TimePeriod(),
    accounts: allAccounts.filter((it) => it.id !== HIDDEN_ACC),
    categories: [food, salary, UNSPECIFIED],
    currency: 'USD',
    minAmount: null,
    maxAmount: null,
    includeKeywords: [],
    excludeKeywords: [],
    includedTags: [],
    excludedTags: [],
    ...patch,
  };
  return {
    filter,
    baseCurrency: 'USD',
    unspecifiedCategoryId: UNSPECIFIED.id,
    range: FromToTimeRange({ from: Instant.parse('2024-01-01T00:00:00Z'), to: Instant.parse('2024-02-01T00:00:00Z') }),
  };
}

async function matching(patch: Partial<ReportFilter> = {}): Promise<string[]> {
  return (await filterReportTransactions(query(patch))).map((it) => it.id).sort();
}

describe('validate', () => {
  it('needs a type, period, account and category, and min ≤ max', () => {
    const { filter } = query();
    expect(validate(filter)).toBe(true);
    expect(validate({ ...filter, trnTypes: [] })).toBe(false);
    expect(validate({ ...filter, period: null })).toBe(false);
    expect(validate({ ...filter, accounts: [] })).toBe(false);
    expect(validate({ ...filter, categories: [] })).toBe(false);
    expect(validate({ ...filter, minAmount: 5, maxAmount: 4 })).toBe(false);
    expect(validate({ ...filter, minAmount: 5, maxAmount: 5 })).toBe(true);
  });
});

describe('filterReportTransactions', () => {
  it('keeps the period, the filter accounts and planned payments', async () => {
    expect(await matching()).toEqual([T(1), T(2), T(3), T(4), T(7), T(8)].sort());
  });

  it('gives the same transactions as table rows, in the same order (CSV export)', async () => {
    const ids = (await filterReportTransactions(query())).map((it) => it.id);
    expect(ids.length).toBeGreaterThan(0);
    expect((await filterReportTransactionRows(query())).map((it) => it.id)).toEqual(ids);
  });

  it('matches nothing without a range', async () => {
    expect(await filterReportTransactions({ ...query(), range: null })).toEqual([]);
  });

  it('filters by category; transfers always pass; Unspecified = no category', async () => {
    expect(await matching({ categories: [food] })).toEqual([T(1), T(4), T(7)].sort());
    expect(await matching({ categories: [UNSPECIFIED] })).toEqual([T(3), T(4)].sort());
  });

  it('filters by type', async () => {
    expect(await matching({ trnTypes: [EXPENSE] })).toEqual([T(1), T(3), T(7)].sort());
  });

  it('filters by account (transfers in or out)', async () => {
    const eurOnly = allAccounts.filter((it) => it.id === EUR_ACC);
    expect(await matching({ accounts: eurOnly })).toEqual([T(3), T(4)].sort());
  });

  it('filters by amount in the base currency', async () => {
    // t1 = 20 USD, t3 = 10 EUR = 20 USD
    expect(await matching({ minAmount: 15, maxAmount: 25 })).toEqual([T(1), T(3)].sort());
    expect(await matching({ minAmount: 60 })).toEqual([T(2), T(8)].sort());
  });

  it('an amount filter converts a transfer from an account that is not selected in its own currency (screen = export)', async () => {
    // 10 EUR from the unselected Euro account → 20 USD into Cash; 10 EUR = 20 USD (1 USD = 0.5 EUR)
    await transactions.save(
      trn(11, {
        accountId: EUR_ACC,
        type: TRANSFER,
        amount: 10,
        toAccountId: USD_ACC,
        toAmount: 20,
        dateTime: day('2024-01-12'),
      }),
    );
    const usdOnly = query({ accounts: allAccounts.filter((it) => it.id === USD_ACC), minAmount: 15, maxAmount: 25 });
    expect((await filterReportTransactions(usdOnly)).map((it) => it.id)).toContain(T(11));
    const report = await buildReport(usdOnly, Instant.parse('2024-01-15T12:00:00Z'));
    expect(report.transactions.map((it) => it.id)).toContain(T(11));
    expect((await filterReportTransactionRows(usdOnly)).map((it) => it.id)).toEqual(
      report.transactions.map((it) => it.id),
    );
    await transactions.deleteById(T(11));
  });

  it('missing exchange rate: an amount filter leaves out what cannot be converted, and reports it', async () => {
    const gbp = account(GBP_ACC, 'Pounds', 'GBP', 3);
    await accounts.save(gbp);
    // 20 GBP has no rate: Kotlin compared it as 0 (it passed a "max 25" filter)
    await transactions.saveMany([
      trn(9, { accountId: GBP_ACC, amount: 20, categoryId: FOOD, dateTime: day('2024-01-11') }),
      trn(10, {
        accountId: GBP_ACC,
        type: TRANSFER,
        amount: 5,
        toAccountId: USD_ACC,
        toAmount: 6,
        dueDate: day('2024-01-28'),
      }),
    ]);
    const withGbp = (patch: Partial<ReportFilter>) => query({ accounts: [...allAccounts, gbp], ...patch });
    const filtered = await filterReportTransactions(withGbp({ minAmount: 0, maxAmount: 25 }));
    expect(filtered.map((it) => it.id)).not.toContain(T(9));
    const report = await buildReport(withGbp({ maxAmount: 25 }), Instant.parse('2024-01-15T12:00:00Z'));
    expect(report.transactions.map((it) => it.id)).not.toContain(T(9));
    expect(report.missingCurrencies).toEqual(['GBP']);
    // without an amount filter it's listed and left out of the totals
    const all = await buildReport(withGbp({}), Instant.parse('2024-01-15T12:00:00Z'));
    expect(all.transactions.map((it) => it.id)).toContain(T(9));
    expect(all.missingCurrencies).toEqual(['GBP']);
    await transactions.deleteById(T(9));
    // a planned GBP transfer alone: the upcoming section shows income / expenses only, the totals' transfers count
    const transferOnly = await buildReport(withGbp({ trnTypes: [TRANSFER] }), Instant.parse('2024-01-15T12:00:00Z'));
    expect(transferOnly.upcoming.map((it) => it.id)).toEqual([T(10)]);
    expect(transferOnly.missingCurrencies).toEqual(['GBP']);
    await transactions.deleteById(T(10));
    await accounts.deleteById(GBP_ACC);
  });

  it('filters by keywords in title or description, ignoring case', async () => {
    expect(await matching({ includeKeywords: ['coffee'] })).toEqual([T(1)]);
    expect(await matching({ includeKeywords: ['PAY', 'snack'] })).toEqual([T(2), T(3)].sort());
    expect(await matching({ excludeKeywords: ['SNACKS'] })).toEqual([T(1), T(2), T(4), T(7), T(8)].sort());
  });

  it('filters by included and excluded tags', async () => {
    expect(await matching({ includedTags: [TAG_A] })).toEqual([T(1), T(3)].sort());
    expect(await matching({ excludedTags: [TAG_B] })).toEqual([T(1), T(2), T(4), T(7), T(8)].sort());
    expect(await matching({ includedTags: [TAG_A], excludedTags: [TAG_B] })).toEqual([T(1)]);
  });
});

describe('buildReport', () => {
  const now = Instant.parse('2024-01-15T12:00:00Z');

  it('builds totals, balance, history and the upcoming/overdue planned payments', async () => {
    const report = await buildReport(query(), now);
    expect(report.incomeExpense.income.toNumber()).toBe(1070);
    expect(report.incomeExpense.expense.toNumber()).toBe(80);
    expect(report.incomeExpense.transferIncome.toNumber()).toBe(50);
    expect(report.incomeExpense.transferExpense.toNumber()).toBe(50);
    expect(report.balance).toBe(990);
    expect(report.upcoming.map((it) => it.id)).toEqual([T(8)]);
    expect(report.upcomingIncomeExpense.income.toNumber()).toBe(70);
    expect(report.overdue.map((it) => it.id)).toEqual([T(7)]);
    expect(report.overdueIncomeExpense.expense.toNumber()).toBe(40);
    expect(report.transactions).toHaveLength(6);
    expect(report.accountIdFilters).toEqual([USD_ACC, EUR_ACC]);
    // newest first, with date dividers between the days
    const trnIds = report.history.filter((it) => 'id' in it && 'type' in it).map((it) => (it as { id: string }).id);
    expect(trnIds).toEqual([T(8), T(7), T(4), T(3), T(1), T(2)]);
    expect(report.history.length).toBeGreaterThan(trnIds.length);
  });

  it('shows transfers as income/expense on demand', async () => {
    const report = await buildReport(query(), now);
    expect(reportIncomeExpenses(report.incomeExpense, false)).toEqual({ income: 1070, expenses: 80 });
    expect(reportIncomeExpenses(report.incomeExpense, true)).toEqual({ income: 1120, expenses: 130 });
  });
});

describe('searchTags', () => {
  it('finds tags by name; blank = all', async () => {
    expect((await searchTags('  WOR ')).map((it) => it.name)).toEqual(['work']);
    expect((await searchTags(' ')).map((it) => it.name).sort()).toEqual(['trip', 'work']);
  });
});
