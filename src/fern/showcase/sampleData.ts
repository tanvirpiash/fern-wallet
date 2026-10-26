/**
 * Sample domain data for the showcase's domain-component sections. Built on demand (UUIDs are random).
 */
import * as Crypto from 'expo-crypto';
import { TransactionType, type Transaction } from '@fern/features/transactions/data/transactions';
import { LoanType, type Loan } from '@fern/features/loans/data/loans';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { AccountTabItem } from '@fern/features/accounts/logic/accountsTab';
import type { Category } from '@fern/features/categories/data/categories';
import type { Tag } from '@fern/features/tags/data/tags';
import type { Budget } from '@fern/features/budgets/data/budgets';
import { serializeIds } from '@fern/features/budgets/logic/budgetIds';
import type { DisplayBudget } from '@fern/features/budgets/logic/budgetTotals';
import type { CategoryData } from '@fern/features/categories/logic/categoryList';
import type { DueSectionData } from '@fern/fern/components';
import type { Instant } from '@js-joda/core';
import { nowInstant, today as todayInAppZone } from '@fern/core/time/clock';
import { TimePeriod, currentMonthPeriod } from '@fern/core/time/period';
import type { DisplayLoan } from '@fern/features/loans/logic/loanList';
import {
  transactionItem,
  type DateDivider,
  type HistoryItem,
  type TransactionItem,
} from '@fern/features/transactions/logic/transactionItem';

export interface SampleData {
  readonly baseCurrency: string;
  readonly accounts: readonly Account[];
  readonly accountsData: readonly AccountTabItem[];
  readonly categories: readonly Category[];
  readonly categoriesData: readonly CategoryData[];
  readonly history: readonly HistoryItem[];
  readonly upcoming: DueSectionData;
  readonly overdue: DueSectionData;
  readonly budgets: readonly DisplayBudget[];
  readonly loans: readonly DisplayLoan[];
  readonly tags: readonly Tag[];
  readonly period: TimePeriod;
}

const DAY = 24 * 60 * 60;

const newId = (): string => Crypto.randomUUID();

function divider(p: Omit<DateDivider, '_tag'>): DateDivider {
  return { _tag: 'TransactionHistoryDateDivider', ...p };
}

function loan(p: Pick<Loan, 'name' | 'amount' | 'type' | 'color' | 'icon'> & Partial<Loan>): Loan {
  return {
    orderNum: 0,
    accountId: null,
    note: null,
    isSynced: false,
    isDeleted: false,
    dateTime: null,
    id: newId(),
    ...p,
  };
}

function sampleTag(name: string, i: number, now: Instant): Tag {
  return {
    id: newId(),
    name,
    description: null,
    color: 0xff6b4dff | 0,
    icon: null,
    orderNum: i,
    dateTime: now,
    isDeleted: false,
    lastSyncedTime: now,
  };
}

function category(name: string, icon: string, color: number, orderNum: number): Category {
  return { name, color: color | 0, icon, orderNum, isSynced: false, isDeleted: false, id: newId() };
}

function sampleBudget(p: Pick<Budget, 'name' | 'amount' | 'categoryIdsSerialized' | 'orderId'>): Budget {
  return { ...p, accountIdsSerialized: null, isSynced: false, isDeleted: false, id: newId() };
}

function Account(p: Pick<Account, 'name' | 'color' | 'icon' | 'currency' | 'orderNum'> & Partial<Account>): Account {
  return { includeInBalance: true, isSynced: false, isDeleted: false, id: newId(), ...p };
}

/** The account as the Accounts tab shows it (its currency resolved). */
function tabAccount(a: Account, currency: string): AccountTabItem['account'] {
  return { ...a, currency };
}

export function makeSampleData(): SampleData {
  const baseCurrency = 'EUR';
  const cash = Account({ name: 'Cash', color: 0xff14cc9e | 0, icon: 'cash', currency: 'EUR', orderNum: 0 });
  const bank = Account({ name: 'Revolut', color: 0xff457be6 | 0, icon: 'revolut', currency: 'EUR', orderNum: 1 });
  const usd = Account({
    name: 'US card',
    color: 0xfff29f30 | 0,
    icon: 'bank',
    currency: 'USD',
    orderNum: 2,
    includeInBalance: false,
  });
  const accounts = [cash, bank, usd];

  const groceries = category('Groceries', 'groceries', 0xff2e9e6b, 0);
  const rent = category('Rent', 'house', 0xff5b6ee1, 1);
  const food = category('Restaurants', 'restaurant', 0xffe0794a, 2);
  const salary = category('Salary', 'work', 0xff14cc9e, 3);
  const categories = [groceries, rent, food, salary];

  const now = nowInstant();
  const today = todayInAppZone();
  const trn = (
    p: Pick<Transaction, 'accountId' | 'type' | 'amount'> & Partial<Transaction> & { tags?: readonly Tag[] },
  ): TransactionItem =>
    transactionItem(
      {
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
        id: newId(),
        ...p,
      },
      p.tags,
    );

  const history: HistoryItem[] = [
    divider({ date: today, income: 2400, expenses: 58.4 }),
    trn({
      accountId: bank.id,
      type: TransactionType.INCOME,
      amount: 2400,
      title: 'October salary',
      categoryId: salary.id,
      dateTime: now,
    }),
    trn({
      accountId: cash.id,
      type: TransactionType.EXPENSE,
      amount: 58.4,
      title: null,
      categoryId: groceries.id,
      dateTime: now,
      tags: [sampleTag('weekly', 0, now)],
    }),
    divider({ date: today.minusDays(1), income: 0, expenses: 0 }),
    trn({
      accountId: bank.id,
      type: TransactionType.TRANSFER,
      amount: 200,
      toAccountId: usd.id,
      toAmount: 216.3,
      title: 'Top up',
      dateTime: now.minusSeconds(DAY),
    }),
    trn({
      accountId: bank.id,
      type: TransactionType.EXPENSE,
      amount: 34.9,
      title: 'Dinner with Ana',
      description: 'Pizza and drinks',
      categoryId: food.id,
      dateTime: now.minusSeconds(DAY),
    }),
  ];

  const upcomingTrns = [
    trn({
      accountId: bank.id,
      type: TransactionType.EXPENSE,
      amount: 950,
      title: 'Rent',
      categoryId: rent.id,
      dueDate: now.plusSeconds(6 * DAY),
      recurringRuleId: newId(),
    }),
  ];
  const overdueTrns = [
    trn({
      accountId: cash.id,
      type: TransactionType.EXPENSE,
      amount: 29.99,
      title: 'Internet',
      dueDate: now.minusSeconds(3 * DAY),
    }),
  ];

  const accountsData = [
    {
      account: tabAccount(cash, 'EUR'),
      balance: 412.5,
      balanceBaseCurrency: null,
      monthlyIncome: 0,
      monthlyExpenses: 58.4,
    },
    {
      account: tabAccount(bank, 'EUR'),
      balance: 8120.36,
      balanceBaseCurrency: null,
      monthlyIncome: 2400,
      monthlyExpenses: 1184.9,
    },
    {
      account: tabAccount(usd, 'USD'),
      balance: 1316.3,
      balanceBaseCurrency: 1216.7,
      monthlyIncome: 216.3,
      monthlyExpenses: 0,
    },
  ];

  const categoriesData: CategoryData[] = [
    { category: groceries, monthlyBalance: -412.4, monthlyIncome: 0, monthlyExpenses: 412.4 },
    { category: salary, monthlyBalance: 2400, monthlyIncome: 2400, monthlyExpenses: 0 },
  ];

  const budgets: DisplayBudget[] = [
    {
      budget: sampleBudget({
        name: 'Food',
        amount: 500,
        categoryIdsSerialized: serializeIds([groceries.id, food.id]),
        orderId: 0,
      }),
      spentAmount: 447.3,
    },
    {
      budget: sampleBudget({ name: 'Everything', amount: 1500, categoryIdsSerialized: null, orderId: 1 }),
      spentAmount: 1726,
    },
  ];

  const loans: DisplayLoan[] = [
    {
      loan: loan({ name: 'Car loan', amount: 6000, type: LoanType.BORROW, color: 0xffe67b45 | 0, icon: 'vehicle' }),
      loanTotalAmount: 6000,
      amountPaid: 2250,
      currencyCode: 'EUR',
      formattedDisplayText: '2,250.00 EUR / 6,000.00 EUR (37.50%)',
      percentPaid: 0.375,
    },
    {
      loan: loan({
        name: 'Ana',
        amount: 120,
        type: LoanType.LEND,
        color: 0xffc34cff | 0,
        icon: null,
        accountId: cash.id,
      }),
      loanTotalAmount: 120,
      amountPaid: 120,
      currencyCode: 'EUR',
      formattedDisplayText: '120.00 EUR / 120.00 EUR (100.00%)',
      percentPaid: 1,
    },
  ];

  return {
    baseCurrency,
    accounts,
    accountsData,
    categories,
    categoriesData,
    history,
    upcoming: { trns: upcomingTrns, expanded: true, income: 0, expenses: 950 },
    overdue: { trns: overdueTrns, expanded: true, income: 0, expenses: 29.99 },
    budgets,
    loans,
    tags: ['weekly', 'trip', 'work', 'gift'].map((name, i) => sampleTag(name, i, now)),
    period: currentMonthPeriod(1),
  };
}
