/**
 * Characterization of the report (Kotlin `ReportViewModel.filterTransactions` / `setFilter`) on an in-memory DB, with
 * the shared legacy Acts running in a real app runtime.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { TagId } from '@ivy/data/model/Tag';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import { saveRate } from '@ivy/features/exchange-rates/data/exchangeRates';
import * as tags from '@ivy/features/tags/data/tags';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { CalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { loadCategories, loadLegacyAccounts, searchTags } from './legacy';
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
const FOOD = id(11);
const SALARY = id(12);
const TAG_A = id(21);
const TAG_B = id(22);
const UNSPECIFIED = Category({
  name: NotBlankTrimmedString.unsafe('Unspecified'),
  color: ColorInt(0),
  icon: null,
  id: CategoryId(id(99)),
  orderNum: 0,
});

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
  await inMemoryIvyRoomDatabase();
  await initAppRuntime(
    component(
      AccountsAct,
      CategoryRepository,
      TagRepository,
      TransactionRepository,
      TransactionMapper,
      ExchangeAct,
      TrnsWithDateDivsAct,
      CalcTrnsIncomeExpenseAct,
    ),
  );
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

  allAccounts = await loadLegacyAccounts();
  const cats = await loadCategories();
  food = cats.find((it) => it.id.value === FOOD)!;
  salary = cats.find((it) => it.id.value === SALARY)!;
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
    accounts: filter.accounts,
    unspecifiedCategoryId: UNSPECIFIED.id.value,
    range: FromToTimeRange({ from: Instant.parse('2024-01-01T00:00:00Z'), to: Instant.parse('2024-02-01T00:00:00Z') }),
  };
}

async function matching(patch: Partial<ReportFilter> = {}): Promise<string[]> {
  return (await filterReportTransactions(query(patch))).map((it) => it.id.value).sort();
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
    const ids = (await filterReportTransactions(query())).map((it) => it.id.value);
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

  it('filters by keywords in title or description, ignoring case', async () => {
    expect(await matching({ includeKeywords: ['coffee'] })).toEqual([T(1)]);
    expect(await matching({ includeKeywords: ['PAY', 'snack'] })).toEqual([T(2), T(3)].sort());
    expect(await matching({ excludeKeywords: ['SNACKS'] })).toEqual([T(1), T(2), T(4), T(7), T(8)].sort());
  });

  it('filters by included and excluded tags', async () => {
    expect(await matching({ includedTags: [TagId(TAG_A)] })).toEqual([T(1), T(3)].sort());
    expect(await matching({ excludedTags: [TagId(TAG_B)] })).toEqual([T(1), T(2), T(4), T(7), T(8)].sort());
    expect(await matching({ includedTags: [TagId(TAG_A)], excludedTags: [TagId(TAG_B)] })).toEqual([T(1)]);
  });
});

describe('buildReport', () => {
  const now = LocalDateTime.parse('2024-01-15T12:00:00');

  it('builds totals, balance, history and the upcoming/overdue planned payments', async () => {
    const report = await buildReport(query(), now);
    expect(report.incomeExpense.income.toDouble()).toBe(1070);
    expect(report.incomeExpense.expense.toDouble()).toBe(80);
    expect(report.incomeExpense.transferIncome.toDouble()).toBe(50);
    expect(report.incomeExpense.transferExpense.toDouble()).toBe(50);
    expect(report.balance).toBe(990);
    expect(report.upcoming.map((it) => it.id)).toEqual([T(8)]);
    expect(report.upcomingIncomeExpense.income.toDouble()).toBe(70);
    expect(report.overdue.map((it) => it.id)).toEqual([T(7)]);
    expect(report.overdueIncomeExpense.expense.toDouble()).toBe(40);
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
    expect((await searchTags('  WOR ')).map((it) => it.name.value)).toEqual(['work']);
    expect((await searchTags(' ')).map((it) => it.name.value).sort()).toEqual(['trip', 'work']);
  });
});
