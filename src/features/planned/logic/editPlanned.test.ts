import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { toLocalDateTime, toUTC } from '@ivy/core/time/clock';
import { account, category, legacyRuntime, rule, settingsRow } from '../../../../test/fixtures/planned';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as categories from '@ivy/features/categories/data/categories';
import * as settings from '@ivy/features/settings/data/settings';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { EditPlannedScreen } from '@ivy/navigation/Screens';
import * as rules from '../data/plannedPaymentRules';
import {
  createCategory,
  deletePlannedRule,
  IntervalType,
  loadPlannedForm,
  plannedRuleToSave,
  savePlannedRule,
  TransactionType,
  validatePlannedForm,
  type PlannedForm,
} from './editPlanned';

const noon = LocalDateTime.of(2026, 3, 10, 12, 0);

async function form(overrides: Partial<PlannedForm> = {}): Promise<PlannedForm> {
  const loaded = await loadPlannedForm(
    EditPlannedScreen({ plannedPaymentRuleId: 'rule', type: TransactionType.EXPENSE }),
    await accounts.findAll(),
  );
  return { ...loaded, ...overrides };
}

describe('edit planned payment logic', () => {
  beforeAll(legacyRuntime);
  beforeEach(async () => {
    await inMemoryIvyRoomDatabase();
    await settings.save(settingsRow('USD'));
    await accounts.saveMany([
      account({ id: 'acc', orderNum: 0 }),
      account({ id: 'eur', currency: 'EUR', orderNum: 1 }),
    ]);
    await categories.save(category());
  });
  afterEach(() => closeInMemoryDatabase());

  describe('loadPlannedForm', () => {
    it('a new rule: screen prefill, first account, no rule yet', async () => {
      const f = await loadPlannedForm(
        EditPlannedScreen({
          plannedPaymentRuleId: null,
          type: TransactionType.INCOME,
          amount: 5,
          categoryId: 'cat',
          title: 'Salary',
        }),
        await accounts.findAll(),
      );
      expect(f.rule.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(f).toMatchObject({
        type: TransactionType.INCOME,
        amount: 5,
        startDate: null,
        intervalN: null,
        intervalType: null,
        oneTime: false,
        title: 'Salary',
        initialTitle: 'Salary',
        description: null,
      });
      expect(f.account?.id).toBe('acc');
      expect(f.category?.name.value).toBe('Food');
    });

    it('an existing rule: its fields, start date in local time, account and category', async () => {
      await rules.save(rule({ accountId: 'eur', categoryId: 'cat', title: 'Rent', description: 'flat', amount: 700 }));
      const f = await form();
      expect(f.startDate).toEqual(toLocalDateTime(Instant.parse('2026-01-15T10:00:00Z')));
      expect(f).toMatchObject({ amount: 700, title: 'Rent', initialTitle: 'Rent', description: 'flat' });
      expect(f.account?.currency).toBe('EUR');
      expect(f.category?.id.value).toBe('cat');
    });

    it('throws when the rule is gone (Kotlin `!!`)', async () => {
      await expect(form()).rejects.toThrow('not found');
    });
  });

  describe('validatePlannedForm (Save disabled while it fails)', () => {
    const base = {
      type: TransactionType.EXPENSE,
      amount: 10,
      oneTime: false,
      startDate: noon,
      intervalN: 1,
      intervalType: IntervalType.WEEK,
    };
    it.each([
      ['valid recurring', base, true],
      ['valid one-time without interval', { ...base, oneTime: true, intervalN: null, intervalType: null }, true],
      ['transfer', { ...base, type: TransactionType.TRANSFER }, false],
      ['zero amount', { ...base, amount: 0 }, false],
      ['no start date', { ...base, startDate: null }, false],
      ['one-time without start date', { ...base, oneTime: true, startDate: null }, false],
      ['interval 0', { ...base, intervalN: 0 }, false],
      ['no interval type', { ...base, intervalType: null }, false],
    ])('%s', (_name, f, expected) => {
      expect(validatePlannedForm(f)).toBe(expected);
    });
  });

  describe('plannedRuleToSave', () => {
    it('takes the form fields, trims title / description, marks unsynced', async () => {
      await rules.save(rule());
      const f = await form({ title: ' Gym ', description: ' monthly ', amount: 30, startDate: noon });
      expect(plannedRuleToSave(f)).toEqual({
        ...rule(),
        startDate: toUTC(noon),
        title: 'Gym',
        description: 'monthly',
        amount: 30,
        categoryId: null,
        isSynced: false,
      });
    });

    it('Kotlin quirk: an old one-time rule without intervalN / intervalType cannot be saved', async () => {
      await rules.save(rule({ oneTime: true, intervalN: null, intervalType: null }));
      const f = await form({ amount: 99 });
      expect(validatePlannedForm(f)).toBe(true);
      expect(() => plannedRuleToSave(f)).toThrow('no intervalN');
    });
  });

  describe('savePlannedRule / deletePlannedRule', () => {
    it('saves a one-time rule and generates its planned transaction', async () => {
      const r = rule({ oneTime: true, amount: 42, isSynced: false });
      await savePlannedRule(r);
      expect(await rules.findById('rule')).toEqual(r);
      const trns = await transactions.findAllByRecurringRuleId('rule');
      expect(trns).toHaveLength(1);
      expect(trns[0]).toMatchObject({ amount: 42, dueDate: r.startDate, dateTime: null, accountId: 'acc' });
    });

    it('re-saving regenerates the planned transactions of a recurring rule', async () => {
      await savePlannedRule(rule({ intervalN: 1, intervalType: IntervalType.MONTH }));
      const first = await transactions.findAllByRecurringRuleId('rule');
      expect(first.length).toBeGreaterThan(1);
      await savePlannedRule(rule({ intervalN: 1, intervalType: IntervalType.YEAR }));
      const second = await transactions.findAllByRecurringRuleId('rule');
      expect(second.length).toBeLessThan(first.length);
      expect(second.every((t) => t.dateTime == null)).toBe(true);
    });

    it('delete removes the rule and its planned transactions, keeps paid ones', async () => {
      await savePlannedRule(rule({ oneTime: true }));
      const [planned] = await transactions.findAllByRecurringRuleId('rule');
      await transactions.save({ ...planned!, id: 'paid', dateTime: Instant.parse('2026-01-16T00:00:00Z') });
      await deletePlannedRule('rule');
      expect(await rules.findById('rule')).toBeNull();
      expect((await transactions.findAllByRecurringRuleId('rule')).map((t) => t.id)).toEqual(['paid']);
    });
  });

  it('createCategory returns the created category (null for a blank name)', async () => {
    const data = { name: 'Travel', color: { toArgb: () => 5 }, icon: null } as never;
    const created = await createCategory(data);
    expect(created?.name.value).toBe('Travel');
    expect((await categories.findAll()).map((c) => c.name)).toContain('Travel');
    expect(await createCategory({ name: ' ', color: { toArgb: () => 5 }, icon: null } as never)).toBeNull();
  });
});
