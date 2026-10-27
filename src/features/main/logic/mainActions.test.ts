/**
 * Main screen logic (ported from `MainViewModel`): tab selection + back handling, the start (backup flag, exchange
 * rate sync for the base currency) and account creation (`accountCreator`: account + initial balance transaction).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { useAppContext } from '@fern/core/appContext';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { findAll as findAllAccounts } from '@fern/features/accounts/data/accounts';
import { syncExchangeRates } from '@fern/features/exchange-rates/logic/syncExchangeRates';
import * as settings from '@fern/features/settings/data/settings';
import { findAll as findAllTransactions } from '@fern/features/transactions/data/transactions';
import { onMainBackPressed, selectMainTab, useMainTab } from '../hooks/useMainTab';
import { createAccount, startMain } from './mainActions';

vi.mock('@fern/features/exchange-rates/logic/syncExchangeRates', () => ({
  syncExchangeRates: vi.fn(async (_currency: string) => undefined),
}));

describe('main tab', () => {
  beforeEach(() => selectMainTab('home'));

  it('back on Accounts goes to Home; back on Home is not handled (exit)', () => {
    selectMainTab('accounts');
    expect(onMainBackPressed()).toBe(true);
    expect(useMainTab.getState().tab).toBe('home');
    expect(onMainBackPressed()).toBe(false);
    expect(useMainTab.getState().tab).toBe('home');
  });
});

describe('main logic', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'EUR',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 'settings',
    });
  });

  afterAll(() => closeInMemoryDatabase());

  it('start: backup flag into the app context, rates synced for the base currency (failures ignored)', async () => {
    vi.mocked(syncExchangeRates).mockRejectedValueOnce(new Error('offline'));
    prefs.setBoolean(PrefKey.dataBackupCompleted, true);
    await startMain();
    expect(syncExchangeRates).toHaveBeenCalledWith('EUR');
    expect(useAppContext.getState().dataBackupCompleted).toBe(true);

    // back on Main: the failed sync is tried again; once it worked, never again in this app session
    await startMain();
    expect(syncExchangeRates).toHaveBeenCalledTimes(2);
    await startMain();
    await startMain();
    expect(syncExchangeRates).toHaveBeenCalledTimes(2);
  });

  it('a restored backup with another base currency: back on Main, the rates of the new base are synced', async () => {
    vi.mocked(syncExchangeRates).mockClear();
    await startMain();
    expect(syncExchangeRates).not.toHaveBeenCalled();
    // the restore replaces the settings row (another base currency)
    await settings.save({ ...(await settings.findFirst()), currency: 'USD' });
    await startMain();
    expect(syncExchangeRates).toHaveBeenCalledExactlyOnceWith('USD');
    await startMain();
    expect(syncExchangeRates).toHaveBeenCalledTimes(1);
  });

  it('creates an account with its initial balance', async () => {
    await createAccount({
      name: 'Wallet',
      currency: 'EUR',
      color: 0xff00ff00 | 0,
      icon: null,
      balance: 12,
      includeBalance: true,
    });
    const [account] = await findAllAccounts();
    expect([account?.name, account?.currency, account?.includeInBalance]).toEqual(['Wallet', 'EUR', true]);
    expect((await findAllTransactions()).map((it) => [it.accountId, it.amount])).toEqual([[account?.id, 12]]);
  });
});
