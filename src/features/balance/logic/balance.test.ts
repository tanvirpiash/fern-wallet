import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { Instant } from '@js-joda/core';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import { Theme } from '@fern/features/settings/data/settings';
import { saveMany as saveTransactions, TransactionType } from '@fern/features/transactions/data/transactions';
import { TimePeriod } from '@fern/core/time/period';
import { account, transaction } from '../../../../test/featureFixtures';
import { plannedPaymentsAmountFor } from '@fern/features/planned/logic/plannedPayments';
import { loadBalance } from './balance';

// The planned payments amount of the period (`plannedPaymentsAmountFor`) has its own tests and is mocked. The wallet
// balance comes from one BGN account whose only transaction is an income of `balance`.
vi.mock('@fern/features/planned/logic/plannedPayments', () => ({ plannedPaymentsAmountFor: vi.fn() }));

async function legacyAnswers(balance: number, plannedPayments: number): Promise<void> {
  await accounts.saveMany([account('acc', 'BGN', 0)]);
  await saveTransactions([
    transaction(TransactionType.INCOME, 'acc', balance, null, {
      id: 'balance',
      dateTime: Instant.parse('2020-01-01T00:00:00Z'),
    }),
  ]);
  vi.mocked(plannedPaymentsAmountFor).mockResolvedValueOnce(plannedPayments);
}

describe('loadBalance', () => {
  beforeEach(async () => {
    vi.mocked(plannedPaymentsAmountFor).mockReset();
    await openInMemoryDatabase();
    await settings.save({
      theme: Theme.AUTO,
      currency: 'BGN',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 's1',
    });
  });
  afterEach(() => closeInMemoryDatabase());

  it('adds the planned payments of the period to the current balance', async () => {
    await legacyAnswers(1000, -250);
    expect(await loadBalance(TimePeriod(), 1)).toEqual({
      baseCurrencyCode: 'BGN',
      currentBalance: 1000,
      plannedPaymentsAmount: -250,
      balanceAfterPlannedPayments: 750,
      missingCurrencies: [],
    });
  });

  it('missing exchange rate: an account that cannot be converted is left out of the balance and reported', async () => {
    await legacyAnswers(1000, 0);
    await accounts.saveMany([account('jpy', 'JPY', 1)]);
    await saveTransactions([
      transaction(TransactionType.INCOME, 'jpy', 5000, null, {
        id: 'jpy-income',
        dateTime: Instant.parse('2020-01-01T00:00:00Z'),
      }),
    ]);
    expect(await loadBalance(TimePeriod(), 1)).toMatchObject({ currentBalance: 1000, missingCurrencies: ['JPY'] });
  });

  it('multiplies the planned payments by the months ahead (a negative count counts once)', async () => {
    await legacyAnswers(1000, 100);
    expect((await loadBalance(TimePeriod(), 3)).plannedPaymentsAmount).toBe(300);
    await legacyAnswers(1000, 100);
    expect((await loadBalance(TimePeriod(), 0)).plannedPaymentsAmount).toBe(0);
    await legacyAnswers(1000, 100);
    expect(await loadBalance(TimePeriod(), -2)).toMatchObject({
      plannedPaymentsAmount: 100,
      balanceAfterPlannedPayments: 1100,
    });
  });
});
