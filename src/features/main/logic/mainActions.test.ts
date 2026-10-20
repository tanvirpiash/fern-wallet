/**
 * Main screen logic (ported from `MainViewModel`): tab selection + back handling, the start (backup flag, exchange
 * rate sync for the base currency) and account creation through the real app runtime (`AccountCreator`).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Color } from '@ivy/compose/ui/graphics';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { appRuntime, initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { findAll as findAllAccounts } from '@ivy/features/accounts/data/accounts';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';
import * as settings from '@ivy/features/settings/data/settings';
import { findAll as findAllTransactions } from '@ivy/features/transactions/data/transactions';
import { onMainBackPressed, selectMainTab, useMainTab } from '../hooks/useMainTab';
import { createAccount, startMain } from './mainActions';

vi.mock('@ivy/features/exchange-rates/logic/syncExchangeRates', () => ({ syncExchangeRates: vi.fn() }));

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
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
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
    expect((appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx).dataBackupCompleted).toBe(true);
  });

  it('creates an account with its initial balance', async () => {
    await createAccount(
      CreateAccountData({ name: 'Wallet', currency: 'EUR', color: Color(0xff00ff00), icon: null, balance: 12 }),
    );
    const [account] = await findAllAccounts();
    expect([account?.name, account?.currency, account?.includeInBalance]).toEqual(['Wallet', 'EUR', true]);
    expect((await findAllTransactions()).map((it) => [it.accountId, it.amount])).toEqual([[account?.id, 12]]);
  });
});
