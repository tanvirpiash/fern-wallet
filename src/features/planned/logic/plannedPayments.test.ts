import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { account, category, legacyRuntime, rule, settingsRow } from '../../../../test/fixtures/planned';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import * as settings from '@ivy/features/settings/data/settings';
import * as rules from '../data/plannedPaymentRules';
import { IntervalType, TransactionType } from '../data/plannedPaymentRules';
import { loadPlannedPayments } from './plannedPayments';

describe('loadPlannedPayments', () => {
  beforeAll(legacyRuntime);
  beforeEach(async () => {
    await inMemoryIvyRoomDatabase();
    await settings.save(settingsRow('USD'));
    await accounts.save(account());
    await categories.saveMany([category(), category({ id: 'blank', name: ' ' })]);
  });
  afterEach(() => closeInMemoryDatabase());

  it('splits one-time / recurring rules and totals them (recurring per month)', async () => {
    await rules.saveMany([
      rule({ id: 'o1', oneTime: true, amount: 100, type: TransactionType.INCOME }),
      rule({ id: 'o2', oneTime: true, amount: 40, type: TransactionType.EXPENSE }),
      rule({ id: 'o3', oneTime: true, amount: 1, type: TransactionType.TRANSFER }),
      rule({ id: 'r1', amount: 1200, type: TransactionType.INCOME, intervalN: 1, intervalType: IntervalType.YEAR }),
      rule({ id: 'r2', amount: 30, type: TransactionType.EXPENSE, intervalN: 2, intervalType: IntervalType.MONTH }),
      rule({ id: 'gone', oneTime: true, isDeleted: true }),
    ]);
    const data = await loadPlannedPayments();
    expect(data.currency).toBe('USD');
    expect(data.accounts.map((a) => a.id)).toEqual(['acc']);
    // categories as the domain repository returns them: invalid names dropped
    expect(data.categories.map((c) => c.id.value)).toEqual(['cat']);
    // amount DESC
    expect(data.oneTime.map((r) => r.id)).toEqual(['o1', 'o2', 'o3']);
    expect(data.recurring.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(data.oneTimeIncome).toBe(100);
    expect(data.oneTimeExpenses).toBe(40);
    expect(data.recurringIncome).toBe(100);
    expect(data.recurringExpenses).toBe(15);
  });

  it('no rules: empty lists, zero totals', async () => {
    const data = await loadPlannedPayments();
    expect(data).toMatchObject({
      oneTime: [],
      recurring: [],
      oneTimeIncome: 0,
      oneTimeExpenses: 0,
      recurringIncome: 0,
      recurringExpenses: 0,
    });
  });
});
