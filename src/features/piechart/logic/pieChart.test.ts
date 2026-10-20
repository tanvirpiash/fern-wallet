/**
 * Characterization of the pie chart (Kotlin `PieChartAct`) on an in-memory DB, with the shared legacy Acts running in
 * a real app runtime.
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { runLegacy } from '@ivy/core/legacy';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import { saveRate } from '@ivy/features/exchange-rates/data/exchangeRates';
import { legacyService } from '@ivy/features/reports/logic/legacy';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { getAccountTransfersCategory, loadPieChart, type PieChart, type PieChartInput } from './pieChart';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (d: string) => Instant.parse(`${d}T12:00:00Z`);

const USD_ACC = id(1);
const EUR_ACC = id(2);
const HIDDEN_ACC = id(3);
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
  await inMemoryIvyRoomDatabase();
  await initAppRuntime(
    component(
      AccountsAct,
      CategoryRepository,
      TrnsWithRangeAndAccFiltersAct,
      LegacyCalcTrnsIncomeExpenseAct,
      LegacyCategoryIncomeWithAccountFiltersAct,
    ),
  );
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

const summary = (chart: PieChart) =>
  chart.categoryAmounts.map((it) => [it.category?.name.value ?? null, it.amount, it.isCategoryUnspecified] as const);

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

    const withoutTotal = await loadPieChart(
      input({ accountIdFilterList: [USD_ACC], showAccountTransfersCategory: true }),
    );
    expect(withoutTotal.totalAmount).toBe(50);
  });

  it('charts given transactions and lists them per category', async () => {
    const act = await legacyService(TrnsWithRangeAndAccFiltersAct.Tag);
    const all = await runLegacy(
      act.invoke(
        TrnsWithRangeAndAccFiltersAct.Input({ range: RANGE, accountIdFilterSet: new Set([USD_ACC, EUR_ACC]) }),
      ),
    );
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
