/**
 * Characterization of the Home tab data (ported from `HomeViewModel.reload`) and its actions, on an in-memory
 * database with the real app runtime (the legacy Acts run through `runLegacy`). One database for the whole file: the
 * legacy repositories keep in-memory caches across tests (app singletons).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { appRuntime, initAppRuntime } from '@ivy/di/AppRuntime';
import { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { Month } from '@ivy/legacy/data/model/Month';
import { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import { saveRates } from '@ivy/features/exchange-rates/data/exchangeRates';
import * as settings from '@ivy/features/settings/data/settings';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { TransactionType, type Transaction } from '@ivy/features/transactions/data/transactions';
import { activeCustomerJourneyCards, dismissCustomerJourneyCard } from './customerJourney';
import {
  hasTransactions,
  initHomePeriod,
  payOrGet,
  setBuffer,
  shiftMonth,
  skipTransactions,
  switchTheme,
} from './homeActions';
import { loadHome, type HomeData } from './loadHome';

const { INCOME, EXPENSE } = TransactionType;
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

const historyIds = (data: HomeData) =>
  data.history
    .filter((it: TransactionHistoryItem): it is LegacyTransaction => it._tag === 'Transaction')
    .map((it) => it.id)
    .sort();

let hadTransactionsBeforeSeed = true;

describe('Home tab', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    await settings.save({
      theme: settings.Theme.DARK,
      currency: 'USD',
      bufferAmount: 50,
      name: 'Ann',
      isSynced: true,
      isDeleted: false,
      id: 'settings',
    });
    const account = { color: 0, icon: null, isSynced: false, isDeleted: false };
    await accounts.saveMany([
      { ...account, name: 'Cash', currency: 'USD', orderNum: 0, includeInBalance: true, id: 'acc1' },
      { ...account, name: 'Euro', currency: 'EUR', orderNum: 1, includeInBalance: true, id: 'acc2' },
      { ...account, name: 'Hidden', currency: 'USD', orderNum: 2, includeInBalance: false, id: 'acc3' },
    ]);
    await categories.saveMany([
      { name: 'Food', color: 0, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: 'cat1' },
    ]);
    // 1 USD = 0.5 EUR
    await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false }]);
    hadTransactionsBeforeSeed = await hasTransactions();
    await transactions.saveMany([
      tx('t1', { type: INCOME, amount: 100, categoryId: 'cat1', dateTime: Y2020 }),
      tx('t2', { type: EXPENSE, amount: 30, categoryId: 'cat1', dateTime: Y2020 }),
      tx('t3', { type: EXPENSE, amount: 10, accountId: 'acc2', dateTime: Y2020 }),
      tx('t4', { type: INCOME, amount: 40, accountId: 'acc3', dateTime: Y2020 }),
      tx('overdue', { type: EXPENSE, amount: 7, categoryId: 'cat1', dueDate: PAST }),
      tx('upcoming', { type: INCOME, amount: 9, categoryId: 'cat1', dueDate: FUTURE }),
    ]);
  });

  afterAll(() => closeInMemoryDatabase());

  it("loads the period's numbers, history and planned payments", async () => {
    const data = await loadHome(PERIOD, 1);
    expect(data.theme).toBe(settings.Theme.DARK);
    expect(data.name).toBe('Ann');
    expect(data.baseCurrency).toBe('USD');
    expect(data.accounts.map((it) => it.id)).toEqual(['acc1', 'acc2', 'acc3']);
    expect(data.categories.map((it) => it.id.value)).toEqual(['cat1']);
    // balance: Cash 70 + Euro −10 EUR (−20 USD); the excluded account doesn't count
    expect(data.balance).toBe(50);
    expect(data.buffer).toBe(50);
    expect(data.bufferDiff).toBe(0);
    // the period's income / expenses of the accounts in the balance, base currency
    expect(data.income).toBe(100);
    expect(data.expenses).toBe(50);
    expect(historyIds(data)).toEqual(['t1', 't2', 't3', 't4']);
    expect(data.history.filter((it) => it._tag !== 'Transaction').length).toBe(1);
    expect(data.upcoming.trns.map((it) => it.id)).toEqual(['upcoming']);
    expect([data.upcoming.income, data.upcoming.expenses]).toEqual([9, 0]);
    expect(data.overdue.trns.map((it) => it.id)).toEqual(['overdue']);
    expect([data.overdue.income, data.overdue.expenses]).toEqual([0, 7]);
    expect([data.hideBalance, data.hideIncome]).toEqual([false, false]);
    // 4 happened transactions, no planned payment rules
    expect(data.customerJourneyCards.map((it) => it.id)).toEqual(['add_planned_payment']);
  });

  it('reads hide balance / hide income from the settings', async () => {
    prefs.setBoolean(PrefKey.hideCurrentBalance, true);
    prefs.setBoolean(PrefKey.hideIncome, true);
    const data = await loadHome(PERIOD, 1);
    expect([data.hideBalance, data.hideIncome]).toEqual([true, true]);
    prefs.remove(PrefKey.hideCurrentBalance);
    prefs.remove(PrefKey.hideIncome);
  });

  it('has transactions once there are any', () => {
    expect(hadTransactionsBeforeSeed).toBe(false);
    return expect(hasTransactions()).resolves.toBe(true);
  });

  it('saves the buffer and resets the sync columns', async () => {
    await setBuffer(80);
    const saved = await settings.findFirst();
    expect([saved.bufferAmount, saved.isSynced, saved.theme, saved.name]).toEqual([
      80,
      false,
      settings.Theme.DARK,
      'Ann',
    ]);
    expect((await loadHome(PERIOD, 1)).bufferDiff).toBe(50 - 80);
  });

  it('switches to the next theme and applies it', async () => {
    await switchTheme();
    expect((await settings.findFirst()).theme).toBe(settings.Theme.AMOLED_DARK);
    expect((appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx).theme).toBe(settings.Theme.AMOLED_DARK);
  });

  it('pays an upcoming payment and skips the overdue ones', async () => {
    const before = await loadHome(PERIOD, 1);
    await payOrGet(before.upcoming.trns[0]!);
    await skipTransactions(before.overdue.trns);
    const after = await loadHome(PERIOD, 1);
    expect(after.upcoming.trns).toEqual([]);
    expect(after.overdue.trns).toEqual([]);
    expect(historyIds(after)).toEqual(['t1', 't2', 't3', 't4', 'upcoming']);
    expect(await transactions.findById('overdue')).toBeNull();
  });
});

describe('customer journey cards', () => {
  it('follows the Kotlin conditions in ACTIVE_CARDS order', () => {
    const ids = (trnCount: number, planned: number) => activeCustomerJourneyCards(trnCount, planned).map((it) => it.id);
    expect(ids(0, 0)).toEqual(['adjust_balance']);
    expect(ids(1, 0)).toEqual(['add_planned_payment']);
    expect(ids(6, 1)).toEqual([]);
    expect(ids(7, 0)).toEqual(['add_planned_payment', 'expenses_pie_chart']);
    expect(activeCustomerJourneyCards(0, 0)[0]).toMatchObject({ hasDismiss: false, action: 'accountsTab' });
  });

  it('hides a dismissed card for good (`<id>_cj_dismissed`)', () => {
    dismissCustomerJourneyCard('expenses_pie_chart');
    expect(prefs.getBoolean('expenses_pie_chart_cj_dismissed', false)).toBe(true);
    expect(activeCustomerJourneyCards(7, 0).map((it) => it.id)).toEqual(['add_planned_payment']);
  });
});

describe('Home period', () => {
  const ctx = () => appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx;

  it('puts the stored start day in the app context and keeps the selected period', () => {
    prefs.setInt(PrefKey.startDateOfMonth, 5);
    const first = initHomePeriod();
    expect(first.startDayOfMonth).toBe(5);
    expect(ctx().startDayOfMonth).toBe(5);
    expect(first.period).toBe(ctx().selectedPeriod);

    const chosen = TimePeriod({ month: Month.fromMonthValue(3), year: 2021 });
    ctx().updateSelectedPeriodInMemory(chosen);
    expect(initHomePeriod().period).toBe(chosen);
  });

  it('moves a month period by whole months (stored app-wide), not other periods', () => {
    const next = shiftMonth(TimePeriod({ month: Month.fromMonthValue(12), year: 2020 }), 1);
    expect([next?.month?.monthValue, next?.year]).toEqual([1, 2021]);
    expect(ctx().selectedPeriod).toBe(next);
    expect(shiftMonth(PERIOD, -1)).toBeNull();
  });
});
