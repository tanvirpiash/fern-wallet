/**
 * Sample domain data for the showcase's domain-component sections. Built on demand (UUIDs are random).
 */
import { LegacyTag } from '@ivy/base/legacy/LegacyTag';
import { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { LoanType } from '@ivy/features/loans/data/loans';
import type { Account } from '@ivy/features/accounts/data/accounts';
import type { AccountTabItem } from '@ivy/features/accounts/logic/accountsTab';
import type { Category } from '@ivy/features/categories/data/categories';
import type { Tag } from '@ivy/features/tags/data/tags';
import type { Budget } from '@ivy/features/budgets/data/budgets';
import { serializeIds } from '@ivy/features/budgets/logic/budgetIds';
import type { DisplayBudget } from '@ivy/features/budgets/logic/budgetTotals';
import type { CategoryData } from '@ivy/features/categories/logic/categoryList';
import type { DueSectionData } from '@ivy/fern/components';
import { toBigDecimal } from '@ivy/java/math';
import { Instant, LocalDate } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { TimePeriod, currentMonthPeriod } from '@ivy/core/time/period';
import { Loan } from '@ivy/legacy/datamodel/Loan';
import type { DisplayLoan } from '@ivy/features/loans/logic/loanList';
import { TransactionHistoryDateDivider } from '@ivy/wallet/domain/data/TransactionHistoryDateDivider';

export interface SampleData {
  readonly baseCurrency: string;
  readonly accounts: readonly Account[];
  readonly accountsData: readonly AccountTabItem[];
  readonly categories: readonly Category[];
  readonly categoriesData: readonly CategoryData[];
  readonly history: readonly TransactionHistoryItem[];
  readonly upcoming: DueSectionData;
  readonly overdue: DueSectionData;
  readonly budgets: readonly DisplayBudget[];
  readonly loans: readonly DisplayLoan[];
  readonly tags: readonly Tag[];
  readonly period: TimePeriod;
}

const DAY = 24 * 60 * 60;

function category(name: string, icon: string, color: number, orderNum: number): Category {
  return { name, color: color | 0, icon, orderNum, isSynced: false, isDeleted: false, id: UUID.randomUUID() };
}

function sampleBudget(p: Pick<Budget, 'name' | 'amount' | 'categoryIdsSerialized' | 'orderId'>): Budget {
  return { ...p, accountIdsSerialized: null, isSynced: false, isDeleted: false, id: UUID.randomUUID() };
}

function Account(p: Pick<Account, 'name' | 'color' | 'icon' | 'currency' | 'orderNum'> & Partial<Account>): Account {
  return { includeInBalance: true, isSynced: false, isDeleted: false, id: UUID.randomUUID(), ...p };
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

  const now = Instant.now();
  const today = LocalDate.now();
  const trn = (p: Parameters<typeof Transaction>[0]): Transaction => Transaction(p);

  const history: TransactionHistoryItem[] = [
    TransactionHistoryDateDivider({ date: today, income: 2400, expenses: 58.4 }),
    trn({
      accountId: bank.id,
      type: TransactionType.INCOME,
      amount: toBigDecimal(2400),
      title: 'October salary',
      categoryId: salary.id,
      dateTime: now,
    }),
    trn({
      accountId: cash.id,
      type: TransactionType.EXPENSE,
      amount: toBigDecimal(58.4),
      title: null,
      categoryId: groceries.id,
      dateTime: now,
      tags: [LegacyTag({ id: UUID.randomUUID(), name: 'weekly' })],
    }),
    TransactionHistoryDateDivider({ date: today.minusDays(1), income: 0, expenses: 0 }),
    trn({
      accountId: bank.id,
      type: TransactionType.TRANSFER,
      amount: toBigDecimal(200),
      toAccountId: usd.id,
      toAmount: toBigDecimal(216.3),
      title: 'Top up',
      dateTime: now.minusSeconds(DAY),
    }),
    trn({
      accountId: bank.id,
      type: TransactionType.EXPENSE,
      amount: toBigDecimal(34.9),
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
      amount: toBigDecimal(950),
      title: 'Rent',
      categoryId: rent.id,
      dueDate: now.plusSeconds(6 * DAY),
      recurringRuleId: UUID.randomUUID(),
    }),
  ];
  const overdueTrns = [
    trn({
      accountId: cash.id,
      type: TransactionType.EXPENSE,
      amount: toBigDecimal(29.99),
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
      loan: Loan({ name: 'Car loan', amount: 6000, type: LoanType.BORROW, color: 0xffe67b45 | 0, icon: 'vehicle' }),
      loanTotalAmount: 6000,
      amountPaid: 2250,
      currencyCode: 'EUR',
      formattedDisplayText: '2,250.00 EUR / 6,000.00 EUR (37.50%)',
      percentPaid: 0.375,
    },
    {
      loan: Loan({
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

  const tag = (name: string, i: number): Tag => ({
    id: UUID.randomUUID(),
    name,
    description: null,
    color: 0xff6b4dff | 0,
    icon: null,
    orderNum: i,
    dateTime: now,
    isDeleted: false,
    lastSyncedTime: now,
  });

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
    tags: [tag('weekly', 0), tag('trip', 1), tag('work', 2), tag('gift', 3)],
    period: currentMonthPeriod(1),
  };
}
