/**
 * `executeMany` writes a single-row INSERT as multi-row statements (fewer native calls): the result is the same as row
 * by row — every chunk lands, and a later row with the same key wins, also inside one statement.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { executeMany, queryAll, queryScalar } from './database';
import { insertOrReplaceSql, upsertSql } from './sql';

const COLUMNS = ['name', 'currency', 'color', 'icon', 'orderNum', 'includeInBalance', 'isSynced', 'isDeleted', 'id'];
const row = (id: string, name: string, orderNum: number) => [name, 'USD', 0, null, orderNum, 1, 0, 0, id];

describe('executeMany', () => {
  beforeAll(() => openInMemoryDatabase());
  afterAll(() => closeInMemoryDatabase());

  it('writes more rows than one statement takes, a later duplicate key updating the earlier row', async () => {
    const rows = Array.from({ length: 250 }, (_, i) => row(`a${i}`, `first ${i}`, i));
    rows.push(row('a3', 'second 3', 3));
    await executeMany('accounts', upsertSql('accounts', COLUMNS, ['id']), rows);

    expect(await queryScalar<number>('SELECT COUNT(*) FROM accounts')).toBe(250);
    expect(
      await queryAll('SELECT name FROM accounts WHERE id IN (:ids) ORDER BY orderNum', { ids: ['a3', 'a249'] }),
    ).toEqual([{ name: 'second 3' }, { name: 'first 249' }]);
  });

  it('INSERT OR REPLACE: the last row with a key wins', async () => {
    await executeMany('accounts', insertOrReplaceSql('accounts', COLUMNS), [row('b', 'one', 0), row('b', 'two', 0)]);
    expect(await queryAll("SELECT name FROM accounts WHERE id = 'b'")).toEqual([{ name: 'two' }]);
  });
});
