/**
 * Characterization of the pie chart (Kotlin `PieChartAct`) on an in-memory DB.
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as categories from '@fern/features/categories/data/categories';
import { saveRate } from '@fern/features/exchange-rates/data/exchangeRates';
import * as transactions from '@fern/features/transactions/data/transactions';
import { transactionsOfAccounts } from '@fern/features/transactions/logic/history';
import { getAccountTransfersCategory, loadPieChart, type PieChart, type PieChartInput } from './pieChart';
import { FromToTimeRange } from '@fern/core/time/period';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (d: string) => Instant.parse(`${d}T12:00:00Z`);

const USD_ACC = id(1);
const EUR_ACC = id(2);
const HIDDEN_ACC = id(3);
const GBP_ACC = id(4);
const FOOD = id(11);
const SALARY = id(12);
const T = (n: number) => id(100 + n);

const RANGE = FromToTimeRange({
  from: Instant.parse('2024-01-01T00:00:00Z'),
  to: Instant.parse('2024-02-01T00:00:00Z'),
});

const account = (accId: string, currency: string, includeInBalance: boolean): accounts.Account => ({
  name: accId,
  currency,
  color: 0,
  icon: null,
  orderNum: 0,
  includeInBalance,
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
  id: T(n),
  ...p,
});

beforeAll(async () => {
  await openInMemoryDatabase();
  await accounts.saveMany([
    account(USD_ACC, 'USD', true),
    account(EUR_ACC, 'EUR', true),
    account(HIDDEN_ACC, 'USD', false),
  ]);
  await categories.saveMany([
    { name: 'Food', color: 1, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: FOOD },
    { name: 'Salary', color: 2, icon: null, orderNum: 1, isSynced: false, isDeleted: false, id: SALARY },
  ]);
  // 1 USD = 0.5 EUR
  await saveRate({ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false });
  await transactions.saveMany([
    trn(1, { amount: 20, categoryId: FOOD, dateTime: day('2024-01-05') }),
    trn(2, { amount: 30, dateTime: day('2024-01-06') }),
    trn(3, { accountId: HIDDEN_ACC, amount: 100, categoryId: FOOD, dateTime: day('2024-01-07') }),
    trn(4, { accountId: EUR_ACC, amount: 10, categoryId: FOOD, dateTime: day('2024-01-08') }),
    trn(5, { type: INCOME, amount: 500, categoryId: SALARY, dateTime: day('2024-01-03') }),
    trn(6, { type: TRANSFER, amount: 40, toAccountId: EUR_ACC, toAmount: 20, dateTime: day('2024-01-09') }),
    trn(7, { amount: 99, categoryId: FOOD, dateTime: day('2024-02-09') }),
  ]);
});

afterAll(() => closeInMemoryDatabase());

const input = (p: Partial<PieChartInput>): PieChartInput => ({
  baseCurrency: 'USD',
  range: RANGE,
  type: EXPENSE,
  accountIdFilterList: [],
  treatTransferAsIncExp: false,
  showAccountTransfersCategory: false,
  existingTransactions: [],
  ...p,
});

/** The slices' shares as the screen shows them (`amount / total`), summed in percent. */
const shareSum = (chart: PieChart) =>
  Math.round(chart.categoryAmounts.reduce((sum, it) => sum + it.amount / chart.totalAmount, 0) * 100);

const summary = (chart: PieChart) =>
  chart.categoryAmounts.map((it) => [it.category?.name ?? null, it.amount, it.isCategoryUnspecified] as const);

describe('loadPieChart', () => {
  it('charts the period over the accounts included in the balance, by amount', async () => {
    const chart = await loadPieChart(input({}));
    expect(chart.totalAmount).toBe(70);
    // Food = 20 USD + 10 EUR (= 20 USD); Unspecified = 30; the hidden account's 100 is left out
    expect(summary(chart)).toEqual([
      ['Food', 40, false],
      [null, 30, true],
    ]);
    expect(chart.categoryAmounts.every((it) => it.associatedTransactions.length === 0)).toBe(true);
  });

  it('charts income', async () => {
    const chart = await loadPieChart(input({ type: INCOME }));
    expect(chart.totalAmount).toBe(500);
    expect(summary(chart)).toEqual([['Salary', 500, false]]);
  });

  it('adds "Account transfers" for an account filter, and counts transfers in the total on demand', async () => {
    const chart = await loadPieChart(
      input({ accountIdFilterList: [USD_ACC], showAccountTransfersCategory: true, treatTransferAsIncExp: true }),
    );
    expect(chart.totalAmount).toBe(90);
    expect(summary(chart)).toEqual([
      ['Account Transfers', 40, true],
      [null, 30, true],
      ['Food', 20, false],
    ]);
    const transfers = chart.categoryAmounts[0]!;
    expect(transfers.category).toBe(getAccountTransfersCategory());
    expect(transfers.associatedTransactions.map((it) => it.id)).toEqual([T(6)]);

    expect(shareSum(chart)).toBe(100);
  });

  it('"transfers as income/expense" off: no "Account transfers" slice, the shares add up to 100%', async () => {
    // Kotlin showed a 40 slice next to a total of 50 (80% + 60% + 40% = 180%)
    const chart = await loadPieChart(input({ accountIdFilterList: [USD_ACC], showAccountTransfersCategory: true }));
    expect(chart.totalAmount).toBe(50);
    expect(summary(chart)).toEqual([
      [null, 30, true],
      ['Food', 20, false],
    ]);
    expect(shareSum(chart)).toBe(100);
  });

  it('income with transfers in: the slice is the transfers counted in the total', async () => {
    const chart = await loadPieChart(
      input({
        type: INCOME,
        accountIdFilterList: [EUR_ACC],
        showAccountTransfersCategory: true,
        treatTransferAsIncExp: true,
      }),
    );
    // the 20 EUR transfer into the EUR account (= 40 USD) is the only income
    expect(summary(chart)).toEqual([['Account Transfers', 40, true]]);
    expect(chart.totalAmount).toBe(40);
    expect(shareSum(chart)).toBe(100);
  });

  it('missing exchange rate: amounts that cannot be converted are left out and reported', async () => {
    await accounts.save(account(GBP_ACC, 'GBP', true));
    await transactions.save(
      trn(8, { accountId: GBP_ACC, amount: 1000, categoryId: FOOD, dateTime: day('2024-01-10') }),
    );
    const chart = await loadPieChart(input({}));
    expect(chart.totalAmount).toBe(70);
    expect(summary(chart)).toEqual([
      ['Food', 40, false],
      [null, 30, true],
    ]);
    expect(chart.missingCurrencies).toEqual(['GBP']);
    // the income chart doesn't contain the GBP expense: nothing left out there
    expect((await loadPieChart(input({ type: INCOME }))).missingCurrencies).toEqual([]);
    await transactions.deleteById(T(8));
    await accounts.deleteById(GBP_ACC);
  });

  it('charts given transactions and lists them per category', async () => {
    const all = await transactionsOfAccounts(RANGE, new Set([USD_ACC, EUR_ACC]));
    const given = all.filter((it) => it.id === T(1) || it.id === T(4));
    const chart = await loadPieChart(input({ existingTransactions: given }));
    expect(chart.totalAmount).toBe(40);
    expect(summary(chart)).toEqual([['Food', 40, false]]);
    expect(chart.categoryAmounts[0]!.associatedTransactions.map((it) => it.id).sort()).toEqual([T(1), T(4)].sort());
  });

  it('rejects transfers as the chart type', async () => {
    await expect(loadPieChart(input({ type: TRANSFER }))).rejects.toThrow('not supported transactionType - TRANSFER');
  });
});
