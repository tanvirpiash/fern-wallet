import { ZoneId } from '@js-joda/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { appRuntime } from '@ivy/di/AppRuntime';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { CAR, EUR_ACCOUNT, FOOD, seedWallet } from '../../../../test/featureFixtures';
import { saveMany } from '../data/budgets';
import { loadBudgetsOverview } from './loadBudgets';

const budget = (
  id: string,
  amount: number,
  orderId: number,
  categoryIds: string | null,
  accountIds: string | null,
) => ({
  name: id,
  amount,
  categoryIdsSerialized: categoryIds,
  accountIdsSerialized: accountIds,
  isSynced: false,
  isDeleted: false,
  orderId,
  id,
});

// Runs the bridged legacy Acts (month range, history transactions, exchange) on the real app runtime.
describe('loadBudgetsOverview', () => {
  beforeAll(async () => {
    await seedWallet();
    prefs.setInt(PrefKey.startDateOfMonth, 5);
    await saveMany([
      budget('all', 300, 0, null, null),
      budget('food', 60, 1, FOOD, null),
      budget('food-eur', 10, 2, FOOD, EUR_ACCOUNT),
      budget('car', 40, 3, `${CAR}`, null),
    ]);
  });

  it("computes each budget's spending this month and the totals", async () => {
    const overview = await loadBudgetsOverview();
    expect(overview.baseCurrency).toBe('USD');
    expect(overview.budgets.map((it) => [it.budget.id, it.spentAmount])).toEqual([
      ['all', 30 + 20 + 5 + 7],
      ['food', 50],
      ['food-eur', 20],
      ['car', 5],
    ]);
    expect(overview.appBudgetMax).toBe(300);
    expect(overview.categoryBudgetsTotal).toBe(110);
    expect(overview.totalRemainingBudget).toBe(110 - 50 - 20 - 5);
    expect(overview.categories).toEqual([
      { id: FOOD, name: 'Food', color: 0 },
      { id: CAR, name: 'Car', color: 0 },
    ]);
    expect(overview.timeRange.from?.atZone(ZoneId.SYSTEM).dayOfMonth()).toBe(5);
    // Kotlin `initStartDayOfMonthInMemory`: the start day is put in the app context
    expect(appRuntime().runSync(IvyWalletCtx.Tag).startDayOfMonth).toBe(5);
  });
});
