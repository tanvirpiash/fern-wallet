import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as budgets from './budgets';
import type { Budget } from './budgets';

const budget = (overrides: Partial<Budget> = {}): Budget => ({
  name: 'Monthly',
  amount: 500,
  categoryIdsSerialized: 'c1,c2',
  accountIdsSerialized: null,
  isSynced: false,
  isDeleted: false,
  orderId: 0,
  id: 'b1',
  ...overrides,
});

describe('budgets data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a budget with null id lists', async () => {
    const b = budget({ categoryIdsSerialized: null, accountIdsSerialized: null, amount: 12.5 });
    await budgets.save(b);
    expect(await budgets.findById('b1')).toEqual(b);
    expect(await budgets.findById('x')).toBeNull();
  });

  it('findAll skips deleted budgets and orders by orderId', async () => {
    await budgets.saveMany([
      budget({ id: 'a', orderId: 2 }),
      budget({ id: 'b', orderId: 1 }),
      budget({ id: 'c', orderId: 0, isDeleted: true }),
    ]);
    expect((await budgets.findAll()).map((it) => it.id)).toEqual(['b', 'a']);
  });

  it('findByIsSyncedAndIsDeleted filters both flags', async () => {
    await budgets.saveMany([
      budget({ id: 'a', isSynced: true }),
      budget({ id: 'b', isSynced: false }),
      budget({ id: 'c', isSynced: true, isDeleted: true }),
    ]);
    expect((await budgets.findByIsSyncedAndIsDeleted(true)).map((it) => it.id)).toEqual(['a']);
    expect((await budgets.findByIsSyncedAndIsDeleted(true, true)).map((it) => it.id)).toEqual(['c']);
    expect((await budgets.findByIsSyncedAndIsDeleted(false)).map((it) => it.id)).toEqual(['b']);
  });

  it('finds the max orderId and deletes', async () => {
    expect(await budgets.findMaxOrderNum()).toBeNull();
    await budgets.saveMany([budget({ id: 'a', orderId: 3 }), budget({ id: 'b', orderId: 8 })]);
    expect(await budgets.findMaxOrderNum()).toBe(8);
    await budgets.deleteById('a');
    expect((await budgets.findAll()).map((it) => it.id)).toEqual(['b']);
    await budgets.deleteAll();
    expect(await budgets.findAll()).toEqual([]);
  });

  it('reads the same as the old BudgetDao', async () => {
    await budgets.saveMany([
      budget({ id: 'a', orderId: 2 }),
      budget({ id: 'b', orderId: 1, accountIdsSerialized: 'x' }),
    ]);
    expect(await Effect.runPromise(db.budgetDao.findAll())).toEqual(await budgets.findAll());
  });
});
