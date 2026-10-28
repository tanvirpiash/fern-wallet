/** Write serialization, transactions and change notifications of the app database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase, simulateNativeCalls } from '../../../test/db/inMemoryDb';
import {
  appDb,
  configureTransactionChecks,
  type Db,
  executeMany,
  onTablesChanged,
  queryAll,
  queryColumn,
  transaction,
  TransactionMisuseError,
  transactionProgress,
} from './database';

const insertTag = (id: string, db: Db = appDb) =>
  db.execute(
    'INSERT INTO tags (id, name, description, color, icon, orderNum, isDeleted, dateTime, lastSyncedTime) VALUES (:id, :id, NULL, 0, NULL, 0, 0, 0, 0)',
    { id },
  );
const tagCount = (db: Db = appDb) => db.queryScalar<number>('SELECT COUNT(*) FROM tags');
const tagIds = () => queryColumn<string>('SELECT id FROM tags ORDER BY id');
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    await transaction(async (tx) => {
      await insertTag('a', tx);
      await insertTag('b', tx);
      await tx.execute('DELETE FROM accounts WHERE id = :id', { id: 'x' });
      countsSeen = [...countsSeen, await tagCount(tx)];
    });
    offCount();
    expect(countsSeen).toEqual([2, -1]); // nothing announced while the transaction ran
    expect(seen).toEqual([['accounts', 'tags']]);
  });

  it('a failing transaction rolls every write back and still announces its tables', async () => {
    await expect(
      transaction(async (tx) => {
        await insertTag('a', tx);
        await insertTag('a', tx); // duplicate primary key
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
    const slow = transaction(async (tx) => {
      order.push('1 start');
      await insertTag('a', tx);
      await delay(10);
      await insertTag('b', tx);
      order.push('1 end');
    });
    const second = transaction(async (tx) => {
      order.push('2 start');
      expect(await tagCount(tx)).toBe(2);
      await insertTag('c', tx);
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

  it('a write from elsewhere while a transaction runs is not part of it: it survives the rollback', async () => {
    const failing = transaction(async (tx) => {
      await insertTag('in-tx', tx);
      await delay(20);
      throw new Error('step 2 failed');
    });
    await delay(5); // the transaction is running
    const unrelated = insertTag('unrelated'); // e.g. a tap on another screen
    await expect(failing).rejects.toThrow('step 2 failed');
    await unrelated;
    expect(await tagIds()).toEqual(['unrelated']);
  });

  it('a write from elsewhere waits until the running transaction committed', async () => {
    const order: string[] = [];
    const running = transaction(async (tx) => {
      await insertTag('a', tx);
      await delay(20);
      order.push('tx end');
    });
    await delay(5);
    await insertTag('b').then(() => order.push('write'));
    await running;
    expect(order).toEqual(['tx end', 'write']);
    expect(await tagIds()).toEqual(['a', 'b']);
  });

  it("a read from elsewhere waits for the running transaction (one connection: it can't skip its rows)", async () => {
    // SQLite shows a connection its own uncommitted rows and the app has one connection, so a read from outside the
    // transaction waits until it ended: it never sees rows that get rolled back
    const seenDuring: string[][] = [];
    const failing = transaction(async (tx) => {
      await insertTag('phantom', tx);
      await delay(20);
      throw new Error('rolled back');
    });
    await delay(5);
    const read = tagIds().then((ids) => seenDuring.push(ids));
    await expect(failing).rejects.toThrow();
    await read;
    expect(seenDuring).toEqual([[]]);

    const committed = transaction(async (tx) => {
      await insertTag('real', tx);
      await delay(10);
    });
    await delay(2);
    expect(await tagIds()).toEqual(['real']); // answered after the commit
    await committed;
  });

  it('a read already under way when a transaction begins finishes first (it never sees rows that get rolled back)', async () => {
    // on the device a read is several native calls: a transaction beginning between them showed it its rows
    simulateNativeCalls();
    const read = tagIds();
    const failing = transaction(async (tx) => {
      await insertTag('phantom', tx);
      await delay(5);
      throw new Error('rolled back');
    });
    expect(await read).toEqual([]);
    await expect(failing).rejects.toThrow('rolled back');
    expect(await tagIds()).toEqual([]);
  });

  it('a failing transaction commits none of its writes still running (Promise.all on the handle)', async () => {
    // a write in many chunks next to one that fails: its chunks still to come once the transaction ended ran after
    // ROLLBACK, on their own (a failed backup restore kept 419 of 500 loan records)
    simulateNativeCalls();
    const rows = Array.from({ length: 500 }, (_, i) => [`t${i}`, `t${i}`, null, 0, null, 0, 0, 0, 0]);
    await expect(
      transaction((tx) =>
        Promise.all([
          tx.executeMany(
            'tags',
            'INSERT INTO tags (id, name, description, color, icon, orderNum, isDeleted, dateTime, lastSyncedTime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            rows,
          ),
          (async () => {
            await insertTag('dup', tx);
            await insertTag('dup', tx); // duplicate primary key
          })(),
        ]),
      ),
    ).rejects.toThrow();
    await delay(50); // anything still running has run by now
    expect(await tagCount()).toBe(0);
  });

  it('the handle reads its own uncommitted rows; nested transactions on it join it', async () => {
    await expect(
      transaction(async (tx) => {
        await insertTag('a', tx);
        await tx.transaction(async (inner) => {
          expect(inner).toBe(tx);
          await insertTag('b', inner);
        });
        expect(await tagCount(tx)).toBe(2);
        await tx.executeMany('tags', 'DELETE FROM tags WHERE id = ?', [['b']]);
        expect(await tx.queryAll('SELECT id FROM tags')).toEqual([{ id: 'a' }]);
        throw new Error('undo all');
      }),
    ).rejects.toThrow('undo all');
    expect(await tagCount()).toBe(0);
  });

  it('a handle used after its transaction ended throws (a write that was not awaited)', async () => {
    let leaked: Db | null = null;
    await transaction(async (tx) => {
      leaked = tx;
      await insertTag('a', tx);
    });
    await expect(insertTag('b', leaked!)).rejects.toThrow(/transaction .*ended/);
    expect(await tagIds()).toEqual(['a']);
  });

  it('a module-level call inside a transaction fails fast instead of hanging (sync part, then after an await)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    // its synchronous part: at once, on every engine
    await expect(transaction(async () => insertTag('a'))).rejects.toThrow(TransactionMisuseError);
    // after an await (dev / tests: async stack trace)
    const started = Date.now();
    await expect(
      transaction(async (tx) => {
        await insertTag('a', tx);
        await tagCount(); // mistake: not through `tx`
      }),
    ).rejects.toThrow(/inside the transaction function.*pass `tx` down/);
    expect(Date.now() - started).toBeLessThan(500);
    expect(errors).toHaveBeenCalled();
    expect(await tagCount()).toBe(0); // rolled back; the database is usable afterwards
    errors.mockRestore();
  });

  it('without the stack check (Hermes) the wait limit ends such a call instead of hanging', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    configureTransactionChecks({ waitLimitMs: 100, detectByStack: false });
    try {
      await expect(
        transaction(async (tx) => {
          await insertTag('a', tx);
          await insertTag('b'); // mistake: waits for this transaction
        }),
      ).rejects.toThrow(/Waited 100 ms for a transaction that made no progress/);
      expect(await tagCount()).toBe(0);
      // a long transaction that keeps running statements doesn't fail a call waiting for it
      const long = transaction(async (tx) => {
        for (let i = 0; i < 6; i++) {
          await insertTag(`t${i}`, tx);
          await delay(40);
        }
      });
      await delay(5);
      expect(await tagCount()).toBe(6); // waited ~240 ms, more than the limit
      await long;
      // nor one busy in JavaScript between its statements that reports it (an import mapping rows)
      const busy = transaction(async (tx) => {
        await insertTag('m', tx);
        for (let i = 0; i < 6; i++) {
          await delay(40);
          transactionProgress();
        }
      });
      await delay(5);
      expect(await tagCount()).toBe(7);
      await busy;
    } finally {
      configureTransactionChecks({ waitLimitMs: 1_500, detectByStack: true });
      errors.mockRestore();
    }
  });
});
