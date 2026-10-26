import fs from 'node:fs';
import path from 'node:path';
import * as SQLite from 'expo-sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MigrationTestHelper, migrationFrom } from '../../../test/db/MigrationTestHelper';
import { DB_NAME, databasesDirectory, getDb, openAppDatabase, queryScalar, setDatabaseForTests } from './database';

/** The app database file (Room's `databases/` directory). */
function removeDatabaseFile(): void {
  const file = path.join(databasesDirectory(), DB_NAME);
  for (const suffix of ['', '-wal', '-shm', '-journal']) fs.rmSync(file + suffix, { force: true });
}

/** An account row with the columns of whatever schema the database file has (NOT NULL ones get 0 / ''). */
function insertAccount(name: string): void {
  const db = SQLite.openDatabaseSync(DB_NAME, {}, databasesDirectory());
  const columns = db
    .getAllSync<{ name: string; type: string; notnull: number }>('PRAGMA table_info(accounts)')
    .map((c) => ({ name: c.name, type: c.type, notNull: c.notnull === 1 }));
  const value = (c: (typeof columns)[number]): SQLite.SQLiteBindValue => {
    if (c.name === 'name') return name;
    if (c.name === 'id') return 'a1';
    if (!c.notNull) return null;
    return c.type === 'TEXT' ? '' : 0;
  };
  db.runSync(
    `INSERT INTO accounts (${columns.map((c) => c.name).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map(value),
  );
  db.closeSync();
}

describe('openAppDatabase (app start, headless tasks)', () => {
  let helper: MigrationTestHelper;

  beforeEach(() => {
    setDatabaseForTests(null);
    fs.mkdirSync(databasesDirectory(), { recursive: true });
    removeDatabaseFile();
    helper = new MigrationTestHelper('AppDatabase', [migrationFrom(121)]);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    try {
      await getDb().closeAsync();
    } catch {
      // not open
    }
    setDatabaseForTests(null);
    helper.finished();
    removeDatabaseFile();
  });

  it('first start: creates the database at version 130, in WAL mode', async () => {
    await openAppDatabase();
    expect(await queryScalar<number>('PRAGMA user_version')).toBe(130);
    // write-ahead log, synced at checkpoints (1 = NORMAL)
    expect(await queryScalar<string>('PRAGMA journal_mode')).toBe('wal');
    expect(await queryScalar<number>('PRAGMA synchronous')).toBe(1);
  });

  it.each(Array.from({ length: 130 - 106 + 1 }, (_, i) => 106 + i))(
    'upgrade from the Kotlin app (schema %i) migrates to 130 and keeps the rows',
    async (version) => {
      helper.createDatabase(DB_NAME, version).close();
      insertAccount('Cash');
      const db = await openAppDatabase();
      helper.validate(db, 130);
      expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Cash');
    },
  );

  it('a background task and the UI opening at the same time share one connection', async () => {
    const open = vi.spyOn(SQLite, 'openDatabaseAsync');
    const [task, ui] = await Promise.all([openAppDatabase(), openAppDatabase()]);
    expect(task).toBe(ui);
    expect(await openAppDatabase()).toBe(ui);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('a failed migration closes its connection; "Try again" opens it again', async () => {
    // a schema without a migration path (Kotlin app < 1.0)
    helper.createDatabase(DB_NAME, 104).close();
    const close = vi.spyOn(SQLite.SQLiteDatabase.prototype, 'closeAsync');
    await expect(openAppDatabase()).rejects.toThrow('A migration from 104 to 130 was required but not found.');
    expect(close).toHaveBeenCalledTimes(1);
    expect(() => getDb()).toThrow();

    removeDatabaseFile();
    await openAppDatabase();
    expect(await queryScalar<number>('PRAGMA user_version')).toBe(130);
  });
});
