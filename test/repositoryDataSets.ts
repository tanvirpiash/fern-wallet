/**
 * Realistic database contents for the repository-layer equivalence / characterization tests (domain pass D2a, D3):
 * multi-currency accounts and transfers, planned payments, loans, deleted / blank / invalid rows, rows without
 * dates, tags with associations (valid, blank-named, "deleted", dangling). `seed(set)` replaces the whole content.
 * `plannedAndLoans(now)`: planned payment rules (one-time, recurring, old rules without an interval) with due
 * transactions around `now`, loans with records in other currencies and their transactions.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { clearTables } from '@fern/core/db/database';
import { saveMany as saveAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { saveMany as saveCategories, type Category } from '@fern/features/categories/data/categories';
import { saveMany as saveLoanRecords, LoanRecordType, type LoanRecord } from '@fern/features/loans/data/loanRecords';
import { saveMany as saveLoans, LoanType, type Loan } from '@fern/features/loans/data/loans';
import {
  IntervalType,
  saveMany as savePlannedRules,
  type PlannedPaymentRule,
} from '@fern/features/planned/data/plannedPaymentRules';
import { saveRates, type ExchangeRate } from '@fern/features/exchange-rates/data/exchangeRates';
import { saveMany as saveSettings, Theme, type Settings } from '@fern/features/settings/data/settings';
import { saveAssociations, saveMany as saveTags, type Tag, type TagAssociation } from '@fern/features/tags/data/tags';
import {
  saveMany as saveTransactions,
  TransactionType,
  type Transaction,
} from '@fern/features/transactions/data/transactions';

export interface DataSet {
  readonly name: string;
  readonly settings: readonly Settings[];
  readonly accounts: readonly Account[];
  readonly categories: readonly Category[];
  readonly tags: readonly Tag[];
  readonly associations: readonly TagAssociation[];
  readonly transactions: readonly Transaction[];
  readonly rates: readonly ExchangeRate[];
  readonly loans?: readonly Loan[];
  readonly loanRecords?: readonly LoanRecord[];
  readonly plannedRules?: readonly PlannedPaymentRule[];
}

const TABLES = [
  'settings',
  'accounts',
  'categories',
  'tags',
  'tags_association',
  'transactions',
  'exchange_rates',
  'loans',
  'loan_records',
  'planned_payment_rules',
];

export async function seed(set: DataSet): Promise<void> {
  await clearTables(TABLES);
  await saveSettings(set.settings);
  await saveAccounts(set.accounts);
  await saveCategories(set.categories);
  await saveTags(set.tags);
  await saveAssociations(set.associations);
  await saveTransactions(set.transactions);
  await saveRates(set.rates);
  await saveLoans(set.loans ?? []);
  await saveLoanRecords(set.loanRecords ?? []);
  await savePlannedRules(set.plannedRules ?? []);
}

export const at = (iso: string): Instant => Instant.parse(iso);

export const settings = (currency: string): Settings => ({
  theme: Theme.AUTO,
  currency,
  bufferAmount: 0,
  name: '',
  isSynced: false,
  isDeleted: false,
  id: 'settings',
});

export const account = (id: string, p: Partial<Account> = {}): Account => ({
  name: `Account ${id}`,
  currency: 'USD',
  color: 0xff00ff00,
  icon: null,
  orderNum: 0,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id,
  ...p,
});

export const category = (id: string, p: Partial<Category> = {}): Category => ({
  name: `Category ${id}`,
  color: 0xff0000ff,
  icon: null,
  orderNum: 0,
  isSynced: false,
  isDeleted: false,
  id,
  ...p,
});

export const tag = (id: string, p: Partial<Tag> = {}): Tag => ({
  id,
  name: `tag ${id}`,
  description: null,
  color: 7,
  icon: null,
  orderNum: 0,
  dateTime: at('2021-01-01T00:00:00Z'),
  isDeleted: false,
  lastSyncedTime: at('2021-02-01T00:00:00Z'),
  ...p,
});

export const link = (tagId: string, associatedId: string): TagAssociation => ({
  tagId,
  associatedId,
  lastSyncedTime: at('2021-03-01T00:00:00Z'),
  isDeleted: false,
});

const { INCOME, EXPENSE, TRANSFER } = TransactionType;

export const trn = (id: string, p: Partial<Transaction> = {}): Transaction => ({
  accountId: 'usd',
  type: EXPENSE,
  amount: 10,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: at('2022-05-10T10:00:00Z'),
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: null,
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id,
  ...p,
});

/** Base EUR; USD / EUR / GBP accounts, accounts without (valid) currency, transfers between currencies, planned. */
export const MULTI_CURRENCY: DataSet = {
  name: 'multi-currency',
  settings: [settings('EUR')],
  accounts: [
    account('usd', { name: 'Cash', currency: 'USD', orderNum: 0, icon: 'Cash' }),
    account('eur', { name: '  Bank  ', currency: ' eur ', orderNum: 1, icon: ' bank ' }),
    account('gbp', { name: 'London', currency: 'GBP', orderNum: 2, includeInBalance: false }),
    account('none', { name: 'No currency', currency: null, orderNum: 3 }),
    account('blank', { name: 'Blank currency', currency: '   ', orderNum: 4, icon: 'two words' }),
  ],
  categories: [
    category('food', { name: 'Food', icon: 'Groceries', orderNum: 1 }),
    category('car', { name: ' Car ', orderNum: 0 }),
  ],
  tags: [],
  associations: [],
  transactions: [
    trn('t01', {
      type: INCOME,
      amount: 1500,
      accountId: 'usd',
      title: '  Salary ',
      description: '  ',
      categoryId: 'food',
    }),
    trn('t02', {
      type: EXPENSE,
      amount: 12.5,
      accountId: 'eur',
      categoryId: 'food',
      dateTime: at('2022-05-11T08:00:00Z'),
    }),
    trn('t03', { type: TRANSFER, amount: 100, accountId: 'usd', toAccountId: 'eur', toAmount: 92.3 }),
    trn('t04', { type: TRANSFER, amount: 50, accountId: 'eur', toAccountId: 'gbp', toAmount: null }),
    trn('t05', { type: TRANSFER, amount: 20, accountId: 'gbp', toAccountId: 'none', toAmount: -4 }),
    trn('t06', { type: TRANSFER, amount: 30, accountId: 'none', toAccountId: 'blank', toAmount: 0 }),
    trn('t07', {
      type: EXPENSE,
      amount: 40,
      accountId: 'gbp',
      dateTime: null,
      dueDate: at('2022-06-01T00:00:00Z'),
      recurringRuleId: 'rule1',
      categoryId: 'car',
    }),
    trn('t08', {
      type: INCOME,
      amount: 41,
      accountId: 'none',
      dateTime: null,
      dueDate: at('2022-04-01T00:00:00Z'),
      recurringRuleId: 'rule1',
      toAccountId: 'usd',
      toAmount: 3,
      attachmentUrl: 'file://receipt',
    }),
    trn('t09', {
      type: EXPENSE,
      amount: 42,
      accountId: 'blank',
      dateTime: at('2022-05-12T00:00:00Z'),
      dueDate: at('2022-05-01T00:00:00Z'),
      paidForDateTime: at('2022-05-01T00:00:00Z'),
      recurringRuleId: 'rule2',
      isSynced: true,
    }),
    trn('t10', { type: EXPENSE, amount: 200, accountId: 'usd', loanId: 'loan1', title: 'Loan' }),
    trn('t11', { type: INCOME, amount: 20, accountId: 'usd', loanId: 'loan1', loanRecordId: 'record1' }),
    trn('t12', { type: EXPENSE, amount: 0.1 + 0.2, accountId: 'eur', dateTime: at('2023-01-01T00:00:00Z') }),
  ],
  rates: [
    { baseCurrency: 'EUR', currency: 'USD', rate: 1.08, manualOverride: false },
    { baseCurrency: 'EUR', currency: 'GBP', rate: 0.86, manualOverride: true },
  ],
};

/** Deleted / blank / invalid rows and rows without dates. Base currency " bgn " (normalized to BGN). */
export const INVALID_ROWS: DataSet = {
  name: 'invalid rows',
  settings: [settings(' bgn ')],
  accounts: [
    account('usd', { name: 'Cash', currency: 'usd', orderNum: 0 }),
    account('other', { name: 'Other', currency: 'EUR', orderNum: 1 }),
    account('blankName', { name: '   ', orderNum: 2 }),
    account('deleted', { name: 'Gone', isDeleted: true, orderNum: 3 }),
    account('none', { name: 'Default', currency: null, orderNum: 4 }),
  ],
  categories: [
    category('ok', { name: 'Ok', icon: 'UPPER' }),
    category('blank', { name: '  ' }),
    category('deleted', { name: 'Deleted', isDeleted: true }),
    category('icon', { name: 'Icon', icon: 'a b', orderNum: 2 }),
    category('emptyIcon', { name: 'Empty icon', icon: '', orderNum: 3 }),
  ],
  tags: [],
  associations: [],
  transactions: [
    trn('ok', { accountId: 'usd', amount: 5 }),
    trn('deleted', { accountId: 'usd', isDeleted: true }),
    trn('noTime', { accountId: 'usd', dateTime: null, dueDate: null }),
    trn('zero', { accountId: 'usd', amount: 0 }),
    trn('negative', { accountId: 'usd', amount: -3 }),
    trn('infinite', { accountId: 'usd', amount: Number.POSITIVE_INFINITY }),
    trn('blankAccount', { accountId: 'blankName' }),
    trn('deletedAccount', { accountId: 'deleted' }),
    trn('missingAccount', { accountId: 'nope' }),
    trn('noDestination', { type: TRANSFER, accountId: 'usd', toAccountId: null }),
    trn('self', { type: TRANSFER, accountId: 'usd', toAccountId: 'usd' }),
    trn('toDeleted', { type: TRANSFER, accountId: 'usd', toAccountId: 'deleted' }),
    trn('toMissing', { type: TRANSFER, accountId: 'usd', toAccountId: 'nope' }),
    trn('toBlank', { type: TRANSFER, accountId: 'usd', toAccountId: 'blankName' }),
    trn('validTransfer', {
      type: TRANSFER,
      accountId: 'usd',
      toAccountId: 'other',
      toAmount: Number.POSITIVE_INFINITY,
    }),
    trn('fromDefault', { type: INCOME, accountId: 'none', amount: 1, categoryId: 'ok', title: ' ' }),
    trn('dueOnly', { accountId: 'other', dateTime: null, dueDate: at('2030-01-01T00:00:00Z'), categoryId: 'blank' }),
  ],
  rates: [
    { baseCurrency: 'BGN', currency: 'USD', rate: 0.55, manualOverride: false },
    { baseCurrency: ' ', currency: 'USD', rate: 1, manualOverride: false },
    { baseCurrency: 'BGN', currency: 'EUR', rate: 0, manualOverride: true },
    { baseCurrency: 'bgn', currency: ' gbp ', rate: 0.4, manualOverride: true },
  ],
};

/** Tags: several per transaction, blank-named, "deleted", same creation second, dangling associations. */
export const TAGGED: DataSet = {
  name: 'tagged',
  settings: [settings('USD')],
  accounts: [account('usd', { name: 'Cash' }), account('eur', { name: 'Euro', currency: 'EUR', orderNum: 1 })],
  categories: [category('food', { name: 'Food' })],
  tags: [
    tag('work', { name: 'work', dateTime: at('2020-01-01T10:00:00.100Z'), orderNum: 2 }),
    tag('home', { name: '  home  ', icon: ' House ', dateTime: at('2021-06-01T00:00:00Z'), orderNum: 1 }),
    tag('blank', { name: '   ', dateTime: at('2022-01-01T00:00:00Z') }),
    tag('deleted', { name: 'old', isDeleted: true, dateTime: at('2019-01-01T00:00:00Z'), description: 'kept' }),
    tag('sameSecond', { name: 'trip', dateTime: at('2020-01-01T10:00:00.900Z'), orderNum: 3 }),
    tag('newest', { name: 'newest', dateTime: at('2023-01-01T00:00:00Z'), icon: 'a b', orderNum: 4 }),
  ],
  associations: [
    link('work', 'tx1'),
    link('home', 'tx1'),
    link('blank', 'tx1'),
    link('deleted', 'tx2'),
    link('missingTag', 'tx2'),
    link('blank', 'tx3'),
    link('sameSecond', 'tx4'),
    link('work', 'tx4'),
    link('work', 'notATransaction'),
  ],
  transactions: [
    trn('tx1', { accountId: 'usd', amount: 3, categoryId: 'food' }),
    trn('tx2', { type: INCOME, accountId: 'eur', amount: 4, dateTime: at('2022-05-12T10:00:00Z') }),
    trn('tx3', { type: TRANSFER, accountId: 'usd', toAccountId: 'eur', amount: 5, toAmount: 4.5 }),
    trn('tx4', { accountId: 'usd', amount: 6, dateTime: null, dueDate: at('2022-07-01T00:00:00Z') }),
    trn('tx5', { accountId: 'usd', amount: 7, isDeleted: true }),
  ],
  rates: [],
};

/** No settings row (base currency from the device region), one account without a currency. */
export const NO_SETTINGS: DataSet = {
  name: 'no settings',
  settings: [],
  accounts: [account('none', { name: 'Wallet', currency: null })],
  categories: [],
  tags: [],
  associations: [],
  transactions: [trn('n1', { accountId: 'none', amount: 1 })],
  rates: [],
};

export const DATA_SETS: readonly DataSet[] = [MULTI_CURRENCY, INVALID_ROWS, TAGGED, NO_SETTINGS];

export const loan = (id: string, p: Partial<Loan> = {}): Loan => ({
  name: `Loan ${id}`,
  amount: 100,
  type: LoanType.BORROW,
  color: 0xff123456 | 0,
  icon: null,
  orderNum: 0,
  accountId: null,
  note: null,
  isSynced: false,
  isDeleted: false,
  dateTime: LocalDateTime.of(2022, 1, 1, 10, 0),
  id,
  ...p,
});

export const loanRecord = (id: string, loanId: string, p: Partial<LoanRecord> = {}): LoanRecord => ({
  loanId,
  amount: 10,
  note: null,
  dateTime: at('2022-02-01T10:00:00Z'),
  interest: false,
  accountId: null,
  convertedAmount: null,
  loanRecordType: LoanRecordType.DECREASE,
  isSynced: false,
  isDeleted: false,
  id,
  ...p,
});

export const plannedRule = (id: string, p: Partial<PlannedPaymentRule> = {}): PlannedPaymentRule => ({
  startDate: at('2022-01-15T10:00:00Z'),
  intervalN: 1,
  intervalType: IntervalType.MONTH,
  oneTime: false,
  type: EXPENSE,
  accountId: 'eur',
  amount: 10,
  categoryId: null,
  title: null,
  description: null,
  isSynced: true,
  isDeleted: false,
  id,
  ...p,
});

/**
 * Base EUR. Planned payments (rules of every kind, due transactions before / around / after `now`, in several
 * currencies, with and without a category, deleted / invalid ones), loans with records in other currencies and
 * their transactions, a category whose name contains "loan", soft-deleted rows and an account that only the strict
 * legacy mapping rejects (blank currency).
 */
export function plannedAndLoans(now: Instant): DataSet {
  const days = (n: number) => now.plusSeconds(n * 86_400);
  const due = (n: number) => ({ dateTime: null, dueDate: days(n) });
  return {
    name: 'planned and loans',
    settings: [settings('EUR')],
    accounts: [
      account('eur', { name: 'Bank', currency: 'EUR', orderNum: 0 }),
      account('usd', { name: ' Cash ', currency: 'USD', orderNum: 1, icon: ' Cash ' }),
      account('gbp', { name: 'London', currency: ' gbp ', orderNum: 2, includeInBalance: false }),
      account('none', { name: 'No currency', currency: null, orderNum: 3 }),
      account('blankCur', { name: 'Blank currency', currency: '  ', orderNum: 4 }),
      account('jpy', { name: 'Yen', currency: 'JPY', orderNum: 5 }),
      account('blankName', { name: '  ', currency: 'EUR', orderNum: 6 }),
      account('gone', { name: 'Gone', currency: 'USD', isDeleted: true, orderNum: 7 }),
    ],
    categories: [
      category('food', { name: 'Food', orderNum: 0 }),
      category('loans', { name: ' Home LOANS ', icon: 'loan', orderNum: 1 }),
      category('car', { name: 'Car', orderNum: 2, isDeleted: true }),
    ],
    tags: [],
    associations: [],
    transactions: [
      trn('s1', { type: INCOME, amount: 1000, accountId: 'eur', categoryId: 'food', dateTime: days(-3) }),
      trn('s2', { type: EXPENSE, amount: 12.35, accountId: 'usd', categoryId: 'food', dateTime: days(-2) }),
      trn('s3', { type: EXPENSE, amount: 7.1, accountId: 'gbp', categoryId: 'food', dateTime: days(-2) }),
      trn('s4', { type: INCOME, amount: 3.3, accountId: 'none', categoryId: 'food', dateTime: days(-1) }),
      trn('s5', { type: EXPENSE, amount: 0.1 + 0.2, accountId: 'jpy', dateTime: days(-1) }),
      trn('s6', { type: TRANSFER, amount: 50, accountId: 'eur', toAccountId: 'usd', toAmount: 55, categoryId: 'food' }),
      trn('s7', { type: INCOME, amount: 20, accountId: 'usd', dateTime: days(-40) }),
      trn('s8', { type: EXPENSE, amount: 5, accountId: 'blankCur', categoryId: 'food', dateTime: days(-1) }),
      trn('s9', { type: EXPENSE, amount: 9, accountId: 'gone', categoryId: 'food', dateTime: days(-1) }),
      trn('s10', { type: EXPENSE, amount: 99, accountId: 'eur', categoryId: 'food', isDeleted: true }),
      trn('s11', { type: TRANSFER, amount: 4, accountId: 'usd', toAccountId: 'gbp', toAmount: 3, dateTime: days(-2) }),
      // planned (due) transactions
      trn('d1', { type: EXPENSE, amount: 30, accountId: 'usd', recurringRuleId: 'r1', ...due(-10) }),
      trn('d2', { type: EXPENSE, amount: 30, accountId: 'usd', recurringRuleId: 'r1', categoryId: 'food', ...due(-1) }),
      trn('d3', { type: EXPENSE, amount: 30, accountId: 'usd', recurringRuleId: 'r1', categoryId: 'food', ...due(1) }),
      trn('d4', { type: INCOME, amount: 45.5, accountId: 'gbp', recurringRuleId: 'r2', ...due(2) }),
      trn('d5', { type: INCOME, amount: 200, accountId: 'usd', recurringRuleId: 'o1', categoryId: 'food', ...due(5) }),
      trn('d6', { type: EXPENSE, amount: 15, accountId: 'none', recurringRuleId: 'o2', ...due(-5) }),
      trn('d7', { type: INCOME, amount: 8, accountId: 'eur', categoryId: 'food', ...due(20) }),
      trn('d8', { type: TRANSFER, amount: 8, accountId: 'eur', toAccountId: 'usd', ...due(3) }),
      trn('d9', {
        type: EXPENSE,
        amount: 11,
        accountId: 'eur',
        dateTime: days(-2),
        dueDate: days(-2),
        recurringRuleId: 'r1',
      }),
      trn('d10', { type: EXPENSE, amount: 77, accountId: 'eur', isDeleted: true, ...due(4) }),
      trn('d11', { type: EXPENSE, amount: 6, accountId: 'jpy', categoryId: 'food', ...due(-20) }),
      trn('d12', { type: INCOME, amount: 1.5, accountId: 'blankName', ...due(1) }),
      trn('d13', { type: EXPENSE, amount: 2.25, accountId: 'usd', ...due(0) }),
      // loan transactions
      trn('lt1', { type: INCOME, amount: 500, accountId: 'eur', loanId: 'l1', title: 'Borrowed', dateTime: days(-30) }),
      trn('lt2', {
        type: EXPENSE,
        amount: 50,
        accountId: 'usd',
        loanId: 'l1',
        loanRecordId: 'rec1',
        dateTime: days(-20),
      }),
      trn('lt3', { type: EXPENSE, amount: 5, accountId: 'eur', loanId: 'l1', loanRecordId: 'rec2', isDeleted: true }),
      trn('lt4', { type: EXPENSE, amount: 70, accountId: 'usd', loanId: 'l2', title: '  ', dateTime: days(-25) }),
    ],
    rates: [
      { baseCurrency: 'EUR', currency: 'USD', rate: 1.1, manualOverride: false },
      { baseCurrency: 'EUR', currency: 'GBP', rate: 0.85, manualOverride: false },
      { baseCurrency: 'EUR', currency: 'JPY', rate: 0, manualOverride: true },
      { baseCurrency: 'USD', currency: 'EUR', rate: 0.9, manualOverride: false },
    ],
    loans: [
      loan('l1', { name: 'Car loan', amount: 500, type: LoanType.BORROW, accountId: 'eur' }),
      loan('l2', { name: 'Lent', amount: 70, type: LoanType.LEND, accountId: 'usd', orderNum: 1 }),
      loan('l3', { name: 'No account', amount: 30, type: LoanType.LEND, accountId: null, orderNum: 2 }),
      loan('l4', { name: 'Deleted', isDeleted: true, orderNum: 3 }),
    ],
    loanRecords: [
      loanRecord('rec1', 'l1', { amount: 50, accountId: 'usd', convertedAmount: 45.45 }),
      loanRecord('rec2', 'l1', { amount: 5, accountId: 'eur', note: 'same currency' }),
      loanRecord('rec3', 'l1', { amount: 12, accountId: 'gbp', dateTime: at('2022-03-01T10:00:00Z') }),
      loanRecord('rec4', 'l1', { amount: 3, accountId: null, loanRecordType: LoanRecordType.INCREASE }),
      loanRecord('rec5', 'l1', { amount: 1, accountId: 'usd', isDeleted: true }),
      loanRecord('rec6', 'l2', { amount: 7, accountId: 'eur', convertedAmount: 7.7 }),
    ],
    plannedRules: [
      plannedRule('o1', { oneTime: true, type: INCOME, amount: 200, accountId: 'usd', startDate: days(5) }),
      plannedRule('o2', { oneTime: true, type: EXPENSE, amount: 15, accountId: 'none', startDate: days(-5) }),
      plannedRule('o3', { oneTime: true, amount: 4, accountId: 'gbp', intervalN: null, intervalType: null }),
      plannedRule('r1', { amount: 30, accountId: 'usd', intervalN: 1, intervalType: IntervalType.MONTH }),
      plannedRule('r2', {
        type: INCOME,
        amount: 45.5,
        accountId: 'gbp',
        intervalN: 2,
        intervalType: IntervalType.WEEK,
      }),
      plannedRule('r3', { amount: 3, accountId: 'none', intervalN: 3, intervalType: IntervalType.DAY }),
      plannedRule('r4', {
        type: INCOME,
        amount: 1200,
        accountId: 'eur',
        intervalN: 1,
        intervalType: IntervalType.YEAR,
      }),
      plannedRule('r5', { amount: 9, accountId: 'jpy', intervalN: null, intervalType: IntervalType.MONTH }),
      plannedRule('r6', { amount: 2, accountId: 'eur', intervalN: 0, intervalType: IntervalType.MONTH }),
      plannedRule('r7', {
        type: TRANSFER,
        amount: 2,
        accountId: 'eur',
        intervalN: 1,
        intervalType: IntervalType.MONTH,
      }),
      plannedRule('r8', { type: INCOME, amount: 6, accountId: 'usd', intervalN: 1, intervalType: null }),
      plannedRule('r9', {
        type: INCOME,
        amount: 1,
        accountId: 'blankCur',
        intervalN: 7,
        intervalType: IntervalType.DAY,
      }),
      plannedRule('gone', { type: INCOME, amount: 1000, isDeleted: true }),
    ],
  };
}

/**
 * Domain pass D2b (read Acts): base USD, rates incl. a repeating 1/3 and a lower-case code, an excluded account, a
 * deleted account, transfers between currencies, a stale `toAccountId` on an expense, planned payments due around
 * "now" (2024-03-20T15:00Z, zone UTC−5: day boundaries differ from UTC), loans, odd amounts (1.5E-5, 1.2345678E7,
 * 1.0E21, 0.1 + 0.2) and a transaction from 1950 (the date-divider sort's Int truncation).
 */
export const DUE_AND_RANGES: DataSet = {
  name: 'due and ranges',
  settings: [settings('USD')],
  accounts: [
    account('usd', { name: 'Cash', currency: 'USD', orderNum: 0 }),
    account('eur', { name: 'Euro', currency: 'EUR', orderNum: 1 }),
    account('gbp', { name: 'Savings', currency: 'GBP', orderNum: 2, includeInBalance: false }),
    account('jpy', { name: 'Yen', currency: 'jpy', orderNum: 3 }),
    account('chf', { name: 'Franc', currency: 'CHF', orderNum: 4 }),
    account('gone', { name: 'Gone', currency: 'EUR', orderNum: 5, isDeleted: true }),
    account('nocur', { name: 'No currency', currency: null, orderNum: 6 }),
  ],
  categories: [category('food', { name: 'Food', orderNum: 0 }), category('rent', { name: 'Rent', orderNum: 1 })],
  tags: [tag('t1', { name: 'one' }), tag('t2', { name: ' two ' })],
  associations: [link('t1', 'm01'), link('t2', 'm01'), link('t2', 'p02')],
  transactions: [
    // this month (start day 15: 2024-03-15 .. 2024-04-14)
    trn('m01', {
      type: INCOME,
      amount: 2500,
      accountId: 'usd',
      categoryId: 'food',
      dateTime: at('2024-03-16T12:00:00Z'),
    }),
    trn('m02', {
      type: EXPENSE,
      amount: 0.1 + 0.2,
      accountId: 'eur',
      categoryId: 'food',
      dateTime: at('2024-03-17T03:30:00Z'),
    }),
    trn('m03', {
      type: EXPENSE,
      amount: 1.5e-5,
      accountId: 'chf',
      categoryId: 'rent',
      dateTime: at('2024-03-17T05:30:00Z'),
    }),
    trn('m04', { type: INCOME, amount: 12345678.9, accountId: 'jpy', dateTime: at('2024-03-18T10:00:00Z') }),
    trn('m05', {
      type: TRANSFER,
      amount: 100,
      accountId: 'usd',
      toAccountId: 'eur',
      toAmount: 91.37,
      dateTime: at('2024-03-18T11:00:00Z'),
    }),
    trn('m06', {
      type: TRANSFER,
      amount: 50,
      accountId: 'eur',
      toAccountId: 'chf',
      toAmount: 47.25,
      dateTime: at('2024-03-19T04:59:59Z'),
    }),
    trn('m07', {
      type: TRANSFER,
      amount: 33.33,
      accountId: 'gbp',
      toAccountId: 'usd',
      toAmount: 42.1,
      dateTime: at('2024-03-19T05:00:00Z'),
    }),
    trn('m08', {
      type: EXPENSE,
      amount: 7,
      accountId: 'eur',
      toAccountId: 'usd',
      toAmount: 8,
      categoryId: 'rent',
      dateTime: at('2024-03-19T09:00:00Z'),
    }),
    trn('m09', { type: EXPENSE, amount: 3, accountId: 'gone', dateTime: at('2024-03-19T09:00:00Z') }),
    trn('m10', { type: EXPENSE, amount: 4, accountId: 'missing', dateTime: at('2024-03-19T09:00:00Z') }),
    trn('m11', { type: INCOME, amount: 1e21, accountId: 'nocur', dateTime: at('2024-03-20T01:00:00Z') }),
    trn('m12', { type: EXPENSE, amount: 200, accountId: 'usd', loanId: 'loan', dateTime: at('2024-03-20T02:00:00Z') }),
    trn('m13', {
      type: INCOME,
      amount: 20,
      accountId: 'usd',
      loanId: 'loan',
      loanRecordId: 'rec',
      dateTime: at('2024-03-20T14:00:00Z'),
    }),
    trn('m14', { type: EXPENSE, amount: 99, accountId: 'usd', dateTime: at('2024-03-20T16:00:00Z'), isDeleted: true }),
    // earlier
    trn('e01', { type: INCOME, amount: 1000, accountId: 'usd', dateTime: at('2024-01-02T00:00:00Z') }),
    trn('e02', { type: EXPENSE, amount: 10.05, accountId: 'chf', dateTime: at('2023-12-31T23:00:00Z') }),
    trn('e03', { type: INCOME, amount: 5, accountId: 'usd', dateTime: at('1950-01-01T12:00:00Z') }),
    trn('e04', { type: EXPENSE, amount: 6, accountId: 'eur', dateTime: at('1990-06-01T12:00:00Z') }),
    // planned (due dates around now = 2024-03-20T15:00Z = 10:00 local)
    trn('p01', {
      type: EXPENSE,
      amount: 40,
      accountId: 'eur',
      dateTime: null,
      dueDate: at('2024-03-20T04:00:00Z'),
      recurringRuleId: 'r1',
    }),
    trn('p02', {
      type: EXPENSE,
      amount: 41,
      accountId: 'usd',
      dateTime: null,
      dueDate: at('2024-03-20T06:00:00Z'),
      recurringRuleId: 'r1',
    }),
    trn('p03', {
      type: INCOME,
      amount: 42.5,
      accountId: 'chf',
      dateTime: null,
      dueDate: at('2024-03-21T04:59:00Z'),
      categoryId: 'food',
    }),
    trn('p04', { type: INCOME, amount: 43, accountId: 'jpy', dateTime: null, dueDate: at('2024-04-10T00:00:00Z') }),
    trn('p05', { type: EXPENSE, amount: 44, accountId: 'gbp', dateTime: null, dueDate: at('2024-02-01T00:00:00Z') }),
    trn('p06', {
      type: TRANSFER,
      amount: 45,
      accountId: 'usd',
      toAccountId: 'eur',
      toAmount: 41,
      dateTime: null,
      dueDate: at('2024-03-25T00:00:00Z'),
    }),
    trn('p07', { type: EXPENSE, amount: 46, accountId: 'gone', dateTime: null, dueDate: at('2024-03-25T00:00:00Z') }),
    trn('p08', {
      type: EXPENSE,
      amount: 47,
      accountId: 'usd',
      dateTime: null,
      dueDate: at('2023-11-01T00:00:00Z'),
      isDeleted: true,
    }),
    trn('p09', { type: INCOME, amount: 48, accountId: 'nocur', dateTime: null, dueDate: at('2024-05-01T00:00:00Z') }),
  ],
  rates: [
    { baseCurrency: 'USD', currency: 'EUR', rate: 0.92, manualOverride: false },
    { baseCurrency: 'USD', currency: 'GBP', rate: 0.79, manualOverride: false },
    { baseCurrency: 'USD', currency: 'JPY', rate: 151.23, manualOverride: false },
    { baseCurrency: 'USD', currency: 'jpy', rate: 150, manualOverride: true },
    { baseCurrency: 'USD', currency: 'CHF', rate: 1 / 3, manualOverride: false },
    { baseCurrency: 'EUR', currency: 'USD', rate: 1.087, manualOverride: false },
  ],
};

/** The D2a sets plus the D2b one. */
export const READ_ACT_DATA_SETS: readonly DataSet[] = [...DATA_SETS, DUE_AND_RANGES];
