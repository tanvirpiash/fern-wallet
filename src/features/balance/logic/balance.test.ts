import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { runLegacy } from '@ivy/core/legacy';
import { Instant } from '@js-joda/core';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as settings from '@ivy/features/settings/data/settings';
import { Theme } from '@ivy/features/settings/data/settings';
import { saveMany as saveTransactions, TransactionType } from '@ivy/features/transactions/data/transactions';
import { TimePeriod } from '@ivy/core/time/period';
import { account, transaction } from '../../../../test/featureFixtures';
import { loadBalance } from './balance';

// The planned payments amount is legacy logic (its own tests): `runLegacy` answers it. The wallet balance comes from
// one BGN account whose only transaction is an income of `balance`.
vi.mock('@ivy/core/legacy', () => ({ runLegacy: vi.fn() }));

async function legacyAnswers(balance: number, plannedPayments: number): Promise<void> {
  await accounts.saveMany([account('acc', 'BGN', 0)]);
  await saveTransactions([
    transaction(TransactionType.INCOME, 'acc', balance, null, {
      id: 'balance',
      dateTime: Instant.parse('2020-01-01T00:00:00Z'),
    }),
  ]);
  vi.mocked(runLegacy).mockResolvedValueOnce(plannedPayments);
}

describe('loadBalance', () => {
  beforeEach(async () => {
    vi.mocked(runLegacy).mockReset();
    await inMemoryIvyRoomDatabase();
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
    });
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
