import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { onTablesChanged, queryFirst } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as accounts from './accounts';
import type { Account } from './accounts';

const account = (overrides: Partial<Account> = {}): Account => ({
  name: 'Cash',
  currency: 'USD',
  color: -16711936,
  icon: 'cash',
  orderNum: 0,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id: '00000000-0000-0000-0000-000000000001',
  ...overrides,
});

describe('accounts data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips an account (booleans as 0/1, nulls kept)', async () => {
    const a = account({ currency: null, icon: null, includeInBalance: false, isSynced: true });
    await accounts.save(a);
    expect(await accounts.findById(a.id)).toEqual(a);
    expect(await queryFirst('SELECT includeInBalance, isSynced, isDeleted FROM accounts')).toEqual({
      includeInBalance: 0,
      isSynced: 1,
      isDeleted: 0,
    });
    expect(await accounts.findById('missing')).toBeNull();
  });

  it('findAll filters by isDeleted and orders by orderNum', async () => {
    await accounts.saveMany([
      account({ id: 'a', orderNum: 2 }),
      account({ id: 'b', orderNum: 1 }),
      account({ id: 'c', orderNum: 3, isDeleted: true }),
    ]);
    expect((await accounts.findAll()).map((it) => it.id)).toEqual(['b', 'a']);
    expect((await accounts.findAll(true)).map((it) => it.id)).toEqual(['c']);
  });

  it('save upserts by id', async () => {
    await accounts.save(account({ name: 'Old' }));
    await accounts.save(account({ name: 'New', orderNum: 5 }));
    expect(await accounts.findAll()).toEqual([account({ name: 'New', orderNum: 5 })]);
  });

  it('findMaxOrderNum is null without accounts', async () => {
    expect(await accounts.findMaxOrderNum()).toBeNull();
    await accounts.saveMany([account({ id: 'a', orderNum: 2.5 }), account({ id: 'b', orderNum: 7 })]);
    expect(await accounts.findMaxOrderNum()).toBe(7);
  });

  it('deletes by id and all', async () => {
    await accounts.saveMany([account({ id: 'a' }), account({ id: 'b' })]);
    await accounts.deleteById('a');
    expect((await accounts.findAll()).map((it) => it.id)).toEqual(['b']);
    await accounts.deleteAll();
    expect(await accounts.findAll()).toEqual([]);
  });

  it('announces writes to the accounts table', async () => {
    const seen: string[] = [];
    const off = onTablesChanged((tables) => seen.push(...tables));
    await accounts.save(account());
    await accounts.deleteById('x');
    off();
    expect(seen).toEqual([accounts.ACCOUNTS_TABLE, accounts.ACCOUNTS_TABLE]);
  });

  it('reads the same as the old AccountDao', async () => {
    await accounts.saveMany([account({ id: 'a', orderNum: 2, currency: null }), account({ id: 'b', orderNum: 1 })]);
    const old = await Effect.runPromise(db.accountDao.findAll());
    expect(old).toEqual(await accounts.findAll());
    expect(await Effect.runPromise(db.accountDao.findMaxOrderNum())).toBe(await accounts.findMaxOrderNum());
  });
});
