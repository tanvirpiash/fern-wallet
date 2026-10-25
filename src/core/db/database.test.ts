/** Write serialization, transactions and change notifications of the app database. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { execute, executeMany, onTablesChanged, queryAll, queryScalar, transaction } from './database';

const insertTag = (id: string) =>
  execute(
    'INSERT INTO tags (id, name, description, color, icon, orderNum, isDeleted, dateTime, lastSyncedTime) VALUES (:id, :id, NULL, 0, NULL, 0, 0, 0, 0)',
    { id },
  );
const tagCount = () => queryScalar<number>('SELECT COUNT(*) FROM tags');

describe('database writes', () => {
  let seen: string[][];
  let off: () => void;
  beforeEach(async () => {
    await openInMemoryDatabase();
    seen = [];
    off = onTablesChanged((tables) => seen.push([...tables].sort()));
  });
  afterEach(() => {
    off();
    closeInMemoryDatabase();
  });

  it('announces the tables of a transaction once, after it committed', async () => {
    let countsSeen: (number | null)[] = [];
    const offCount = onTablesChanged(() => {
      countsSeen.push(-1);
    });
    await transaction(async () => {
      await insertTag('a');
      await insertTag('b');
      await execute('DELETE FROM accounts WHERE id = :id', { id: 'x' });
      countsSeen = [...countsSeen, await tagCount()];
    });
    offCount();
    expect(countsSeen).toEqual([2, -1]); // nothing announced while the transaction ran
    expect(seen).toEqual([['accounts', 'tags']]);
  });

  it('a failing transaction rolls every write back and still announces its tables', async () => {
    await expect(
      transaction(async () => {
        await insertTag('a');
        await insertTag('a'); // duplicate primary key
      }),
    ).rejects.toThrow();
    expect(await tagCount()).toBe(0);
    expect(seen).toEqual([['tags']]);
    // the database is usable afterwards
    await insertTag('b');
    expect(await tagCount()).toBe(1);
  });

  it('runs two transactions one after the other (no interleaving)', async () => {
    const order: string[] = [];
    const slow = transaction(async () => {
      order.push('1 start');
      await insertTag('a');
      await new Promise((r) => setTimeout(r, 10));
      await insertTag('b');
      order.push('1 end');
    });
    const second = transaction(async () => {
      order.push('2 start');
      expect(await tagCount()).toBe(2);
      await insertTag('c');
      order.push('2 end');
    });
    await Promise.all([slow, second]);
    expect(order).toEqual(['1 start', '1 end', '2 start', '2 end']);
  });

  it('executeMany is atomic: a failing row writes none', async () => {
    const sql =
      'INSERT INTO tags (id, name, description, color, icon, orderNum, isDeleted, dateTime, lastSyncedTime) VALUES (?, ?, NULL, 0, NULL, 0, 0, 0, 0)';
    await expect(
      executeMany('tags', sql, [
        ['a', 'a'],
        ['b', null],
      ]),
    ).rejects.toThrow();
    expect(await queryAll('SELECT * FROM tags')).toEqual([]);
  });
});
