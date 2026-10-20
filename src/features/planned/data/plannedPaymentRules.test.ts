import * as Effect from 'effect/Effect';
import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { queryFirst } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as rules from './plannedPaymentRules';
import { IntervalType, TransactionType, type PlannedPaymentRule } from './plannedPaymentRules';

const at = (ms: number) => Instant.ofEpochMilli(ms);

const rule = (overrides: Partial<PlannedPaymentRule> = {}): PlannedPaymentRule => ({
  startDate: at(1_000),
  intervalN: 1,
  intervalType: IntervalType.MONTH,
  oneTime: false,
  type: TransactionType.EXPENSE,
  accountId: 'acc',
  amount: 10,
  categoryId: null,
  title: null,
  description: null,
  isSynced: false,
  isDeleted: false,
  id: 'p1',
  ...overrides,
});

const ids = (list: readonly PlannedPaymentRule[]) => list.map((it) => it.id);

describe('plannedPaymentRules data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a rule (Instant startDate, enums as TEXT, booleans as 0/1)', async () => {
    const r = rule({ categoryId: 'cat', title: 'Rent', description: 'd', oneTime: true });
    await rules.save(r);
    expect(await rules.findById('p1')).toEqual(r);
    expect(await queryFirst('SELECT startDate, intervalType, oneTime, type FROM planned_payment_rules')).toEqual({
      startDate: 1_000,
      intervalType: 'MONTH',
      oneTime: 1,
      type: 'EXPENSE',
    });
  });

  it('keeps null columns null', async () => {
    const r = rule({ startDate: null, intervalN: null, intervalType: null });
    await rules.save(r);
    expect(await rules.findById('p1')).toEqual(r);
  });

  it('findAll / findAllByOneTime skip deleted rules and order by amount DESC, startDate ASC', async () => {
    await rules.saveMany([
      rule({ id: 'a', amount: 5, startDate: at(2) }),
      rule({ id: 'b', amount: 50, startDate: at(3) }),
      rule({ id: 'c', amount: 5, startDate: at(1), oneTime: true }),
      rule({ id: 'd', amount: 500, isDeleted: true }),
    ]);
    expect(ids(await rules.findAll())).toEqual(['b', 'c', 'a']);
    expect(ids(await rules.findAllByOneTime(true))).toEqual(['c']);
    expect(ids(await rules.findAllByOneTime(false))).toEqual(['b', 'a']);
  });

  it('findById skips deleted rules; countPlannedPayments counts the live ones', async () => {
    expect(await rules.countPlannedPayments()).toBe(0);
    await rules.saveMany([rule({ id: 'a' }), rule({ id: 'b', isDeleted: true })]);
    expect(await rules.findById('b')).toBeNull();
    expect(await rules.countPlannedPayments()).toBe(1);
  });

  it('findByIsSyncedAndIsDeleted filters both flags', async () => {
    await rules.saveMany([rule({ id: 'a', isSynced: true }), rule({ id: 'b' }), rule({ id: 'c', isDeleted: true })]);
    expect(ids(await rules.findByIsSyncedAndIsDeleted(true))).toEqual(['a']);
    expect(ids(await rules.findByIsSyncedAndIsDeleted(false, true))).toEqual(['c']);
  });

  it('deletedByAccountId soft-deletes the account rules', async () => {
    await rules.saveMany([rule({ id: 'a', isSynced: true }), rule({ id: 'b', accountId: 'other' })]);
    await rules.deletedByAccountId('acc');
    expect(ids(await rules.findAll())).toEqual(['b']);
    expect(ids(await rules.findByIsSyncedAndIsDeleted(false, true))).toEqual(['a']);
  });

  it('upserts and deletes', async () => {
    await rules.saveMany([rule({ id: 'a' }), rule({ id: 'b' })]);
    await rules.save(rule({ id: 'a', amount: 77 }));
    expect((await rules.findById('a'))?.amount).toBe(77);
    await rules.deleteById('a');
    expect(ids(await rules.findAll())).toEqual(['b']);
    await rules.deleteAll();
    expect(await rules.findAll()).toEqual([]);
  });

  it('reads the same as the old PlannedPaymentRuleDao', async () => {
    await rules.saveMany([rule({ id: 'a', amount: 1 }), rule({ id: 'b', amount: 2, startDate: null })]);
    const old = await Effect.runPromise(db.plannedPaymentRuleDao.findAll());
    const now = await rules.findAll();
    const norm = (list: readonly { startDate: Instant | null }[]) =>
      list.map((it) => ({ ...it, startDate: it.startDate?.toEpochMilli() ?? null }));
    expect(norm(old)).toEqual(norm(now));
    expect(await Effect.runPromise(db.plannedPaymentRuleDao.countPlannedPayments())).toBe(
      await rules.countPlannedPayments(),
    );
  });
});
