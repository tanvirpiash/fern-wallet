import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as categories from './categories';
import type { Category } from './categories';

const category = (overrides: Partial<Category> = {}): Category => ({
  name: 'Food',
  color: 123,
  icon: 'food',
  orderNum: 0,
  isSynced: false,
  isDeleted: false,
  id: 'c1',
  ...overrides,
});

describe('categories data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a category with a null icon', async () => {
    const c = category({ icon: null, isSynced: true });
    await categories.save(c);
    expect(await categories.findById('c1')).toEqual(c);
    expect(await categories.findById('nope')).toBeNull();
  });

  it('findAll filters by isDeleted and orders by orderNum', async () => {
    await categories.saveMany([
      category({ id: 'a', orderNum: 3 }),
      category({ id: 'b', orderNum: 1 }),
      category({ id: 'c', orderNum: 2, isDeleted: true }),
    ]);
    expect((await categories.findAll()).map((it) => it.id)).toEqual(['b', 'a']);
    expect((await categories.findAll(true)).map((it) => it.id)).toEqual(['c']);
  });

  it('upserts, finds the max orderNum and deletes', async () => {
    expect(await categories.findMaxOrderNum()).toBeNull();
    await categories.saveMany([category({ id: 'a', orderNum: 4 }), category({ id: 'b', orderNum: 9 })]);
    await categories.save(category({ id: 'a', name: 'Renamed', orderNum: 4 }));
    expect((await categories.findById('a'))?.name).toBe('Renamed');
    expect(await categories.findMaxOrderNum()).toBe(9);
    await categories.deleteById('b');
    expect((await categories.findAll()).map((it) => it.id)).toEqual(['a']);
    await categories.deleteAll();
    expect(await categories.findAll()).toEqual([]);
  });

  it('reads the same as the old CategoryDao', async () => {
    await categories.saveMany([category({ id: 'a', orderNum: 2, icon: null }), category({ id: 'b', orderNum: 1 })]);
    expect(await Effect.runPromise(db.categoryDao.findAll())).toEqual(await categories.findAll());
    expect(await Effect.runPromise(db.categoryDao.findById('a'))).toEqual(await categories.findById('a'));
  });
});
