/**
 * Characterization of the Accounts tab (ported from `AccountsViewModel.startInternally` / `reorder`) on an in-memory
 * database with the real app runtime (`AccountDataAct` / `CalcWalletBalanceAct` run through `runLegacy`).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { account, transaction } from '../../../../test/featureFixtures';
import { saveRates } from '@ivy/features/exchange-rates/data/exchangeRates';
import * as settings from '@ivy/features/settings/data/settings';
import { saveMany as saveTransactions, TransactionType } from '@ivy/features/transactions/data/transactions';
import * as accounts from '../data/accounts';
import { loadAccountsTab, reorderAccounts } from './accountsTab';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const LONG_AGO = Instant.parse('2020-06-15T10:00:00Z');

describe('Accounts tab', () => {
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
    await accounts.saveMany([
      account('acc1', 'USD', 0),
      account('acc2', 'EUR', 1),
      { ...account('acc3', 'USD', 2), includeInBalance: false },
    ]);
    // 1 USD = 0.5 EUR
    await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false }]);
    await saveTransactions([
      transaction(INCOME, 'acc1', 100, null, { dateTime: LONG_AGO }),
      transaction(EXPENSE, 'acc1', 5, null),
      transaction(EXPENSE, 'acc2', 10, null),
      transaction(INCOME, 'acc3', 40, null),
      transaction(TRANSFER, 'acc1', 20, null, { toAccountId: 'acc3', toAmount: 20 }),
    ]);
  });

  afterAll(() => closeInMemoryDatabase());

  it('loads every account with its balance and this month, and the totals', async () => {
    const data = await loadAccountsTab(1);
    expect(data.baseCurrency).toBe('USD');
    expect(
      data.accountsData.map((it) => [
        it.account.id.value,
        it.balance,
        it.balanceBaseCurrency,
        it.monthlyIncome,
        it.monthlyExpenses,
      ]),
    ).toEqual([
      ['acc1', 75, null, 0, 5],
      ['acc2', -10, -20, 0, 10],
      ['acc3', 60, null, 40, 0],
    ]);
    expect(data.totalBalanceWithExcluded).toBe(75 - 20 + 60);
    expect(data.totalBalanceWithoutExcluded).toBe(75 - 20);
  });

  it('counts transfers as income / expenses when the setting is on', async () => {
    prefs.setBoolean(PrefKey.transfersAsIncomeExpense, true);
    const data = await loadAccountsTab(1);
    expect(data.accountsData.map((it) => [it.monthlyIncome, it.monthlyExpenses])).toEqual([
      [0, 25],
      [0, 10],
      [60, 0],
    ]);
    prefs.remove(PrefKey.transfersAsIncomeExpense);
  });

  it('reorders: list position → orderNum (rows written like AccountRepository.save)', async () => {
    const { accountsData } = await loadAccountsTab(1);
    await reorderAccounts([accountsData[2]!, accountsData[0]!, accountsData[1]!]);
    expect((await accounts.findAll()).map((it) => [it.id, it.orderNum, it.isSynced, it.currency])).toEqual([
      ['acc3', 0, true, 'USD'],
      ['acc1', 1, true, 'USD'],
      ['acc2', 2, true, 'EUR'],
    ]);
    expect((await loadAccountsTab(1)).accountsData.map((it) => it.account.id.value)).toEqual(['acc3', 'acc1', 'acc2']);
  });
});
