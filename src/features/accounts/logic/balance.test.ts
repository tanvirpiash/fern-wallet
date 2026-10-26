/**
 * All-time balances from one scan (`accountBalances`): a transaction counts in its own account, a transfer also in
 * its destination. An income / expense that kept a `toAccountId` (e.g. a transfer changed to an expense, or an
 * imported row) no longer changes that other account's balance, and isn't counted twice when it names its own account
 * (Kotlin did both; fixed, user 2026-10-26).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { account, transaction } from '../../../../test/featureFixtures';
import * as settings from '@fern/features/settings/data/settings';
import { saveMany as saveTransactions, TransactionType } from '@fern/features/transactions/data/transactions';
import * as accounts from '../data/accounts';
import { accountBalance, accountBalances, walletBalance } from './balance';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const LONG_AGO = Instant.parse('2020-06-15T10:00:00Z');

describe('account balances', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 'settings',
    });
    await accounts.saveMany([account('a', 'USD', 0), account('b', 'USD', 1)]);
    await saveTransactions([
      transaction(INCOME, 'a', 100, null, { dateTime: LONG_AGO }),
      transaction(TRANSFER, 'a', 30, null, { toAccountId: 'b', toAmount: 30 }),
      // leftover destinations on non-transfers
      transaction(EXPENSE, 'a', 7, null, { toAccountId: 'b', toAmount: 8 }),
      transaction(INCOME, 'b', 5, null, { toAccountId: 'b', toAmount: 5 }),
      // not counted: planned (no dateTime), in the future
      transaction(EXPENSE, 'a', 1000, null, { dateTime: null, dueDate: Instant.now().plusSeconds(86_400) }),
      transaction(EXPENSE, 'a', 1000, null, { dateTime: Instant.now().plusSeconds(86_400) }),
    ]);
  });

  afterAll(() => closeInMemoryDatabase());

  it('counts a transaction in its own account and a transfer also in its destination', async () => {
    const balances = await accountBalances();
    expect(balances.get('a')?.toNumber()).toBe(100 - 30 - 7);
    expect(balances.get('b')?.toNumber()).toBe(30 + 5);
  });

  it('gives the same per account and in the wallet total', async () => {
    expect((await accountBalance('a')).toNumber()).toBe(63);
    expect((await accountBalance('b')).toNumber()).toBe(35);
    expect((await walletBalance({ baseCurrency: 'USD' })).toNumber()).toBe(98);
  });
});
