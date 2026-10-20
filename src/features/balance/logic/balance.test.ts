import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { runLegacy } from '@ivy/core/legacy';
import * as settings from '@ivy/features/settings/data/settings';
import { Theme } from '@ivy/features/settings/data/settings';
import { TimePeriod } from '@ivy/core/time/period';
import { plannedPaymentsAmountFor } from '@ivy/features/planned/logic/plannedPayments';
import { loadBalance } from './balance';

// The wallet balance (a legacy Act through `runLegacy`, answering a BigDecimal) and the planned payments amount of
// the period (`plannedPaymentsAmountFor`) have their own tests.
vi.mock('@ivy/core/legacy', () => ({ runLegacy: vi.fn() }));
vi.mock('@ivy/features/planned/logic/plannedPayments', () => ({ plannedPaymentsAmountFor: vi.fn() }));

function legacyAnswers(balance: number, plannedPayments: number): void {
  vi.mocked(runLegacy).mockResolvedValueOnce({ toDouble: () => balance });
  vi.mocked(plannedPaymentsAmountFor).mockResolvedValueOnce(plannedPayments);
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
    legacyAnswers(1000, -250);
    expect(await loadBalance(TimePeriod(), 1)).toEqual({
      baseCurrencyCode: 'BGN',
      currentBalance: 1000,
      plannedPaymentsAmount: -250,
      balanceAfterPlannedPayments: 750,
    });
  });

  it('multiplies the planned payments by the months ahead (a negative count counts once)', async () => {
    legacyAnswers(1000, 100);
    expect((await loadBalance(TimePeriod(), 3)).plannedPaymentsAmount).toBe(300);
    legacyAnswers(1000, 100);
    expect((await loadBalance(TimePeriod(), 0)).plannedPaymentsAmount).toBe(0);
    legacyAnswers(1000, 100);
    expect(await loadBalance(TimePeriod(), -2)).toMatchObject({
      plannedPaymentsAmount: 100,
      balanceAfterPlannedPayments: 1100,
    });
  });
});
