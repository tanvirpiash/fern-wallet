/**
 * Characterization of the account / category detail screen data (ported from `TransactionsViewModel.start`) and its
 * actions, on an in-memory database with the real app runtime (the legacy Acts/Logic run through `runLegacy`).
 * One database for the whole file: the legacy repositories keep in-memory caches across tests (app singletons).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { queryFirst } from '@ivy/core/db/database';
import { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { runLegacy } from '@ivy/core/legacy';
import { AccountId } from '@ivy/data/model/Account';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { toBigDecimal } from '@ivy/java/math';
import { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import * as plannedRules from '@ivy/features/planned/data/plannedPaymentRules';
import * as settings from '@ivy/features/settings/data/settings';
import { saveRate } from '@ivy/features/exchange-rates/data/exchangeRates';
import * as transactions from '../data/transactions';
import { TransactionType, type Transaction } from '../data/transactions';
import {
  accountTransfers,
  loadTransactionsScreen,
  transactionsMode,
  type TransactionsData,
  type TransactionsTarget,
} from './loadTransactionsScreen';
import {
  deleteAccount,
  deleteCategory,
  deletionConfirmed,
  payOrGet,
  skipTransaction,
  skipTransactions,
} from './transactionsActions';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const Y2020 = Instant.parse('2020-06-15T10:00:00Z');
const PAST = Instant.parse('2001-01-10T10:00:00Z');
const FUTURE = Instant.parse('2099-01-10T10:00:00Z');

/** A custom range around every fixture date (deterministic, unlike "this month"). */
const PERIOD = TimePeriod({
  fromToRange: FromToTimeRange({
    from: Instant.parse('2000-01-01T00:00:00Z'),
    to: Instant.parse('2100-01-01T00:00:00Z'),
  }),
});

const tx = (id: string, overrides: Partial<Transaction>): Transaction => ({
  accountId: 'acc1',
  type: EXPENSE,
  amount: 0,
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
  id,
  ...overrides,
});

const target = (p: Partial<TransactionsTarget>): TransactionsTarget => ({
  accountId: null,
  categoryId: null,
  unspecifiedCategory: false,
  accountIdFilterList: [],
  transactions: [],
  ...p,
});

/** The legacy (route payload) form of a fixture transaction, as Reports passes it. */
const legacy = (t: Transaction): LegacyTransaction =>
  LegacyTransaction({
    id: t.id,
    accountId: t.accountId,
    type: t.type,
    amount: toBigDecimal(t.amount),
    toAccountId: t.toAccountId,
    toAmount: toBigDecimal(t.toAmount ?? t.amount),
    categoryId: t.categoryId,
    dateTime: t.dateTime,
    dueDate: t.dueDate,
  });

const T1 = tx('t1', { type: INCOME, amount: 100, categoryId: 'cat1', dateTime: Y2020 });
const T2 = tx('t2', { type: EXPENSE, amount: 30, categoryId: 'cat1', dateTime: Y2020 });
const T3 = tx('t3', { type: TRANSFER, amount: 20, toAccountId: 'acc2', toAmount: 20, dateTime: Y2020 });
const T4 = tx('t4', { type: EXPENSE, amount: 5, dateTime: Y2020 });
const OVERDUE = tx('t5', { type: EXPENSE, amount: 7, categoryId: 'cat1', dueDate: PAST });
const UPCOMING = tx('t6', { type: INCOME, amount: 9, categoryId: 'cat1', dueDate: FUTURE });

const ids = (list: readonly { readonly id: string }[]) => list.map((it) => it.id).sort();
const historyTrns = (data: TransactionsData) =>
  ids(data.history.filter((it: TransactionHistoryItem): it is LegacyTransaction => it._tag === 'Transaction'));

describe('loadTransactionsScreen', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 'settings',
    });
    const account = { color: 0, icon: null, includeInBalance: true, isSynced: false, isDeleted: false };
    await accounts.saveMany([
      { ...account, name: 'Cash', currency: 'USD', orderNum: 0, id: 'acc1' },
      { ...account, name: 'Savings', currency: 'USD', orderNum: 1, id: 'acc2' },
      { ...account, name: 'Spare', currency: 'USD', orderNum: 2, id: 'acc3' },
    ]);
    const category = { color: 0, icon: null, isSynced: false, isDeleted: false };
    await categories.saveMany([
      { ...category, name: 'Food', orderNum: 0, id: 'cat1' },
      { ...category, name: 'Fun', orderNum: 1, id: 'cat2' },
    ]);
    await transactions.saveMany([T1, T2, T3, T4, OVERDUE, UPCOMING]);
  });

  afterAll(() => closeInMemoryDatabase());

  it('picks the Kotlin start() branch from the route arguments', () => {
    expect(transactionsMode(target({ accountId: 'a', categoryId: 'c' }))).toEqual({ kind: 'account', accountId: 'a' });
    expect(transactionsMode(target({ categoryId: 'c' }))).toEqual({ kind: 'category', categoryId: 'c' });
    expect(transactionsMode(target({ categoryId: 'c', transactions: [legacy(T1)] }))).toEqual({
      kind: 'categoryWithTransactions',
      categoryId: 'c',
    });
    // unspecifiedCategory null (not false) with a list: no branch matches
    expect(() =>
      transactionsMode(target({ categoryId: 'c', unspecifiedCategory: null, transactions: [legacy(T1)] })),
    ).toThrow('no id provided');
    expect(transactionsMode(target({ unspecifiedCategory: true, transactions: [legacy(T3)] }))).toEqual({
      kind: 'accountTransfers',
    });
    expect(transactionsMode(target({ unspecifiedCategory: true }))).toEqual({ kind: 'unspecified' });
    expect(() => transactionsMode(target({}))).toThrow('no id provided');
  });

  it('account: balance over all time, period income/expenses, history, upcoming and overdue', async () => {
    const data = await loadTransactionsScreen(target({ accountId: 'acc1' }), PERIOD, 1);
    expect(data.account?.name).toBe('Cash');
    expect(data.category).toBeNull();
    expect(data.baseCurrency).toBe('USD');
    expect(data.currency).toBe('USD');
    expect(data.balance).toBe(45); // 100 - 30 - 20 (transfer out) - 5
    expect(data.balanceBaseCurrency).toBeNull(); // same currency as the base
    expect(data.income).toBe(100);
    expect(data.expenses).toBe(35); // transfers not counted (pref off)
    expect(data.initWithTransactions).toBe(false);
    expect(data.treatTransfersAsIncomeExpense).toBe(false);
    expect(historyTrns(data)).toEqual(['t1', 't2', 't3', 't4']);
    expect(data.history[0]?._tag).toBe('TransactionHistoryDateDivider');
    expect(ids(data.upcoming.trns)).toEqual(['t6']);
    expect(data.upcoming).toMatchObject({ income: 9, expenses: 0 });
    expect(ids(data.overdue.trns)).toEqual(['t5']);
    expect(data.overdue).toMatchObject({ income: 0, expenses: 7 });
    expect(ids(data.accounts)).toEqual(['acc1', 'acc2', 'acc3']);
    expect(data.categories.map((it) => it.name.value)).toEqual(['Food', 'Fun']);
  });

  it('account: the receiving side of a transfer', async () => {
    const data = await loadTransactionsScreen(target({ accountId: 'acc2' }), PERIOD, 1);
    expect(data.balance).toBe(20);
    expect(historyTrns(data)).toEqual(['t3']);
    expect(data.upcoming.trns).toEqual([]);
  });

  it('account in another currency: balance also in the base currency', async () => {
    await accounts.save({
      name: 'Euro',
      currency: 'EUR',
      color: 0,
      icon: null,
      orderNum: 5,
      includeInBalance: true,
      isSynced: false,
      isDeleted: false,
      id: 'eur',
    });
    await saveRate({ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: true });
    await transactions.save(tx('e1', { type: INCOME, amount: 10, accountId: 'eur', dateTime: Y2020 }));
    const data = await loadTransactionsScreen(target({ accountId: 'eur' }), PERIOD, 1);
    expect(data.currency).toBe('EUR');
    expect(data.balance).toBe(10);
    expect(data.balanceBaseCurrency).toBe(20);
    await transactions.deleteById('e1');
    await accounts.deleteById('eur');
  });

  it('category: stats and history from the database', async () => {
    const data = await loadTransactionsScreen(target({ categoryId: 'cat1' }), PERIOD, 1);
    expect(data.category?.name.value).toBe('Food');
    expect(data.account).toBeNull();
    expect(data.currency).toBe('USD');
    expect(data.balance).toBe(70);
    expect(data.income).toBe(100);
    expect(data.expenses).toBe(30);
    expect(historyTrns(data)).toEqual(['t1', 't2']);
    expect(ids(data.upcoming.trns)).toEqual(['t6']);
    expect(ids(data.overdue.trns)).toEqual(['t5']);
  });

  it('category: an account filter that excludes everything', async () => {
    const data = await loadTransactionsScreen(target({ categoryId: 'cat1', accountIdFilterList: ['acc3'] }), PERIOD, 1);
    expect(data.balance).toBe(0);
    expect(data.income).toBe(0);
    expect(data.expenses).toBe(0);
    expect(historyTrns(data)).toEqual([]);
    // Kotlin: upcoming / overdue ignore the account filter
    expect(ids(data.upcoming.trns)).toEqual(['t6']);
  });

  it('category with a fixed list (Reports): stats from the list without transfers, period locked', async () => {
    const data = await loadTransactionsScreen(
      target({ categoryId: 'cat1', transactions: [legacy(T1), legacy(T2), legacy(T3)] }),
      PERIOD,
      1,
    );
    expect(data.initWithTransactions).toBe(true);
    expect(data.balance).toBe(70);
    expect(data.income).toBe(100);
    expect(data.expenses).toBe(30);
    expect(historyTrns(data)).toEqual(['t1', 't2']);
  });

  it('unspecified category', async () => {
    const data = await loadTransactionsScreen(target({ unspecifiedCategory: true }), PERIOD, 1);
    expect(data.account).toBeNull();
    expect(data.category).toBeNull();
    expect(data.income).toBe(0);
    expect(data.expenses).toBe(5);
    expect(data.balance).toBe(-5);
    expect(historyTrns(data)).toEqual(['t3', 't4']);
    expect(data.upcoming.trns).toEqual([]);
    expect(data.overdue.trns).toEqual([]);
  });

  it('account transfers (Reports): transfer totals of the filtered accounts, the whole list as history', async () => {
    const data = await loadTransactionsScreen(
      target({ unspecifiedCategory: true, accountIdFilterList: ['acc1'], transactions: [legacy(T3), legacy(T4)] }),
      PERIOD,
      1,
    );
    expect(data.category?.name.value).toBe('Account Transfers');
    expect(data.initWithTransactions).toBe(true);
    expect(data.income).toBe(0);
    expect(data.expenses).toBe(20);
    expect(data.balance).toBe(-20);
    expect(historyTrns(data)).toEqual(['t3', 't4']); // Kotlin quirk: not only the transfers
    expect(data.upcoming.trns).toEqual([]);
  });

  it('accountTransfers keeps uncategorized transfers from or to a filtered account', () => {
    const toAcc3 = legacy(tx('x', { type: TRANSFER, accountId: 'acc2', toAccountId: 'acc3', dateTime: Y2020 }));
    const categorized = legacy(tx('y', { type: TRANSFER, categoryId: 'cat1', toAccountId: 'acc2', dateTime: Y2020 }));
    expect(ids(accountTransfers([legacy(T3), legacy(T4), toAcc3, categorized], ['acc3']))).toEqual(['x']);
    expect(ids(accountTransfers([legacy(T3), legacy(T4), toAcc3, categorized], ['acc1']))).toEqual(['t3']);
  });

  it('deletion is confirmed only by the exact name', async () => {
    const data = await loadTransactionsScreen(target({ accountId: 'acc1' }), PERIOD, 1);
    expect(deletionConfirmed(data.account, null, 'Cas')).toBe(false);
    expect(deletionConfirmed(data.account, null, 'cash')).toBe(false);
    expect(deletionConfirmed(data.account, null, 'Cash')).toBe(true);
    const cat = await loadTransactionsScreen(target({ categoryId: 'cat1' }), PERIOD, 1);
    expect(deletionConfirmed(null, cat.category, 'Food')).toBe(true);
    expect(deletionConfirmed(null, cat.category, '')).toBe(false);
  });

  it('pay, skip and skip all planned payments', async () => {
    await transactions.saveMany([
      tx('p1', { type: EXPENSE, amount: 1, accountId: 'acc3', dueDate: PAST }),
      tx('p2', { type: EXPENSE, amount: 2, accountId: 'acc3', dueDate: PAST }),
      tx('p3', { type: EXPENSE, amount: 3, accountId: 'acc3', dueDate: PAST }),
      tx('p4', { type: EXPENSE, amount: 4, accountId: 'acc3', dueDate: PAST }),
    ]);
    let data = await loadTransactionsScreen(target({ accountId: 'acc3' }), PERIOD, 1);
    expect(ids(data.overdue.trns)).toEqual(['p1', 'p2', 'p3', 'p4']);
    const byId = (id: string) => data.overdue.trns.find((it) => it.id === id)!;

    await payOrGet(byId('p1'));
    const paid = await transactions.findById('p1');
    expect(paid?.dateTime).not.toBeNull();
    expect(paid?.dueDate).toBeNull();
    expect(paid?.paidForDateTime).toEqual(PAST);

    await skipTransaction(byId('p2'));
    expect(await transactions.findById('p2')).toBeNull();

    data = await loadTransactionsScreen(target({ accountId: 'acc3' }), PERIOD, 1);
    expect(ids(data.overdue.trns)).toEqual(['p3', 'p4']);
    expect(historyTrns(data)).toEqual(['p1']);
    await skipTransactions(data.overdue.trns);
    data = await loadTransactionsScreen(target({ accountId: 'acc3' }), PERIOD, 1);
    expect(data.overdue.trns).toEqual([]);
    expect(data.balance).toBe(-1);
  });

  it('deleting an account removes its transactions and soft-deletes its planned payment rules', async () => {
    await plannedRules.save({
      startDate: null,
      intervalN: null,
      intervalType: null,
      oneTime: true,
      type: EXPENSE,
      accountId: 'acc3',
      amount: 1,
      categoryId: null,
      title: null,
      description: null,
      isSynced: true,
      isDeleted: false,
      id: 'rule1',
    });
    await deleteAccount('acc3');
    expect(await accounts.findById('acc3')).toBeNull();
    expect(await transactions.findAllByAccount('acc3')).toEqual([]);
    expect(await plannedRules.findById('rule1')).toBeNull();
    expect(
      await queryFirst('SELECT isDeleted, isSynced FROM planned_payment_rules WHERE id = :id', { id: 'rule1' }),
    ).toEqual({ isDeleted: 1, isSynced: 0 });
    // the legacy repository cache (it served acc3 above) forgot it too
    expect(await runLegacy(AccountRepository.Tag.use((it) => it.findById(AccountId('acc3'))))).toBeNull();
    const data = await loadTransactionsScreen(target({ accountId: 'acc1' }), PERIOD, 1);
    expect(ids(data.accounts)).toEqual(['acc1', 'acc2']);
  });

  it('deleting a category', async () => {
    await deleteCategory('cat2');
    expect(await categories.findById('cat2')).toBeNull();
    const data = await loadTransactionsScreen(target({ accountId: 'acc1' }), PERIOD, 1);
    expect(data.categories.map((it) => it.name.value)).toEqual(['Food']);
  });
});
