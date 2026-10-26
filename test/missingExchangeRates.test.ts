/**
 * Missing exchange rate (user decision 2026-10-25): an amount that can't be converted to the base currency is LEFT
 * OUT of every total — never counted 1:1 — and the screens get the currencies they left out (`missingCurrencies`) to
 * warn about it. Scenario: the seeded USD wallet (EUR has a rate) plus a JPY account without a rate, with this month's
 * JPY income / expenses / planned payment. Every total must be the same as before the JPY data was added.
 */
import { Instant } from '@js-joda/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { CAR, FOOD, account, seedWallet, transaction } from './featureFixtures';
import { currentMonthPeriod, toRange } from '@fern/core/time/period';
import { saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { loadAccountsTab } from '@fern/features/accounts/logic/accountsTab';
import { loadBalance } from '@fern/features/balance/logic/balance';
import { saveMany as saveBudgets } from '@fern/features/budgets/data/budgets';
import { loadBudgetsOverview } from '@fern/features/budgets/logic/loadBudgets';
import { loadCategoriesWithStats } from '@fern/features/categories/logic/loadCategories';
import { loadHome } from '@fern/features/home/logic/loadHome';
import { loadPieChart } from '@fern/features/piechart/logic/pieChart';
import { buildReport } from '@fern/features/reports/logic/report';
import { loadAccounts, loadCategories } from '@fern/features/reports/logic/reportData';
import { saveMany as saveTransactions, TransactionType } from '@fern/features/transactions/data/transactions';
import { loadTransactionsScreen } from '@fern/features/transactions/logic/loadTransactionsScreen';

const JPY_ACCOUNT = '0a000000-0000-0000-0000-000000000009';
const { INCOME, EXPENSE } = TransactionType;

/** Every base-currency total of the screens, and the currencies each one reports as left out. */
async function totals() {
  const period = currentMonthPeriod(1);
  const home = await loadHome(period, 1);
  const accountsTab = await loadAccountsTab(1);
  const categories = await loadCategoriesWithStats();
  const budgets = await loadBudgetsOverview();
  const balance = await loadBalance(period, 1);
  const allAccounts = await loadAccounts();
  const report = await buildReport({
    filter: {
      trnTypes: [INCOME, EXPENSE],
      period,
      accounts: allAccounts,
      categories: await loadCategories(),
      currency: 'USD',
      minAmount: null,
      maxAmount: null,
      includeKeywords: [],
      excludeKeywords: [],
      includedTags: [],
      excludedTags: [],
    },
    baseCurrency: 'USD',
    accounts: allAccounts,
    unspecifiedCategoryId: 'unspecified',
    range: toRange(period, 1),
  });
  const pie = await loadPieChart({
    baseCurrency: 'USD',
    range: toRange(period, 1),
    type: EXPENSE,
    accountIdFilterList: [],
    treatTransferAsIncExp: false,
    showAccountTransfersCategory: false,
    existingTransactions: [],
  });
  const food = await loadTransactionsScreen(
    { accountId: null, categoryId: FOOD, unspecifiedCategory: null, accountIdFilterList: [], transactions: [] },
    period,
    1,
  );
  return {
    numbers: {
      home: [home.balance, home.income, home.expenses, home.upcoming.income, home.upcoming.expenses],
      accountsTab: [accountsTab.totalBalanceWithExcluded, accountsTab.totalBalanceWithoutExcluded],
      categories: categories.categories.map((it) => [it.category.name, it.monthlyIncome, it.monthlyExpenses]),
      budgets: budgets.budgets.map((it) => it.spentAmount),
      balance: [balance.currentBalance, balance.plannedPaymentsAmount],
      report: [report.incomeExpense.income.toNumber(), report.incomeExpense.expense.toNumber(), report.balance],
      pie: [pie.totalAmount, ...pie.categoryAmounts.map((it) => it.amount)],
      food: [food.income, food.expenses, food.balance],
    },
    missing: {
      home: home.missingCurrencies,
      accountsTab: accountsTab.missingCurrencies,
      categories: categories.missingCurrencies,
      budgets: budgets.missingCurrencies,
      balance: balance.missingCurrencies,
      report: report.missingCurrencies,
      pie: pie.missingCurrencies,
      food: food.missingCurrencies,
    },
  };
}

describe('missing exchange rate', () => {
  beforeAll(async () => {
    await seedWallet();
    await saveBudgets([
      {
        name: 'Food',
        amount: 500,
        categoryIdsSerialized: FOOD,
        accountIdsSerialized: null,
        isSynced: false,
        isDeleted: false,
        orderId: 0,
        id: '0b000000-0000-0000-0000-000000000001',
      },
    ]);
  });

  it('leaves the JPY amounts out of every total and reports JPY', async () => {
    const before = await totals();
    expect(Object.values(before.missing).every((it) => it.length === 0)).toBe(true);

    await saveAccounts([account(JPY_ACCOUNT, 'JPY', 2)]);
    await saveTransactions([
      transaction(INCOME, JPY_ACCOUNT, 50000, CAR),
      transaction(EXPENSE, JPY_ACCOUNT, 3000, FOOD),
      transaction(EXPENSE, JPY_ACCOUNT, 1200, FOOD, {
        dateTime: null,
        dueDate: Instant.now().plusSeconds(60),
      }),
    ]);
    const after = await totals();

    // before: 50,000 JPY counted as 50,000 USD (Kotlin's deprecated helper) or silently as 0
    expect(after.numbers).toEqual(before.numbers);
    expect(after.missing).toEqual({
      home: ['JPY'],
      accountsTab: ['JPY'],
      categories: ['JPY'],
      budgets: ['JPY'],
      balance: ['JPY'],
      report: ['JPY'],
      pie: ['JPY'],
      food: ['JPY'],
    });
  });
});
