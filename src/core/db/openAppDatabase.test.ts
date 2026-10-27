import fs from 'node:fs';
import path from 'node:path';
import * as SQLite from 'expo-sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DB_NAME,
  databasesDirectory,
  getDb,
  openAppDatabase,
  queryColumn,
  queryScalar,
  setDatabaseForTests,
} from './database';
import { FERN_INDEXES } from './fernIndexes';

/** The app database file (the `databases/` directory). */
function removeDatabaseFile(): void {
  const file = path.join(databasesDirectory(), DB_NAME);
  for (const suffix of ['', '-wal', '-shm', '-journal']) fs.rmSync(file + suffix, { force: true });
}

describe('openAppDatabase (app start, headless tasks)', () => {
  beforeEach(() => {
    setDatabaseForTests(null);
    fs.mkdirSync(databasesDirectory(), { recursive: true });
    removeDatabaseFile();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    try {
      await getDb().closeAsync();
    } catch {
      // not open
    }
    setDatabaseForTests(null);
    removeDatabaseFile();
  });

  it('first start: creates the tables and indexes at version 130, in WAL mode', async () => {
    await openAppDatabase();
    expect(await queryScalar<number>('PRAGMA user_version')).toBe(130);
    expect(
      await queryColumn<string>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      ),
    ).toEqual([
      'accounts',
      'budgets',
      'categories',
      'exchange_rates',
      'loan_records',
      'loans',
      'planned_payment_rules',
      'settings',
      'tags',
      'tags_association',
      'transactions',
      'users',
    ]);
    expect(
      await queryColumn<string>("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'fern_idx_%'"),
    ).toHaveLength(FERN_INDEXES.length);
    // write-ahead log, synced at checkpoints (1 = NORMAL)
    expect(await queryScalar<string>('PRAGMA journal_mode')).toBe('wal');
    expect(await queryScalar<number>('PRAGMA synchronous')).toBe(1);
  });

  it('a later start keeps the rows and changes nothing', async () => {
    await openAppDatabase();
    await getDb().execAsync(
      "INSERT INTO categories (name, color, icon, orderNum, isSynced, isDeleted, id) VALUES ('Food', 0, NULL, 0, 0, 0, 'c1')",
    );
    await getDb().closeAsync();
    setDatabaseForTests(null);
    const transaction = vi.spyOn(SQLite.SQLiteDatabase.prototype, 'withTransactionSync');
    await openAppDatabase();
    expect(await queryScalar<string>('SELECT name FROM categories')).toBe('Food');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('a background task and the UI opening at the same time share one connection', async () => {
    const open = vi.spyOn(SQLite, 'openDatabaseAsync');
    const [task, ui] = await Promise.all([openAppDatabase(), openAppDatabase()]);
    expect(task).toBe(ui);
    expect(await openAppDatabase()).toBe(ui);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("a database of another version isn't upgraded: the start fails, closes its connection, and opens after a reinstall", async () => {
    const old = SQLite.openDatabaseSync(DB_NAME, {}, databasesDirectory());
    old.execSync(
      'CREATE TABLE accounts (name TEXT NOT NULL, id TEXT NOT NULL PRIMARY KEY); PRAGMA user_version = 129;',
    );
    old.closeSync();
    const close = vi.spyOn(SQLite.SQLiteDatabase.prototype, 'closeAsync');
    await expect(openAppDatabase()).rejects.toThrow('This database (version 129) is from an older build of the app');
    expect(close).toHaveBeenCalledTimes(1);
    expect(() => getDb()).toThrow();

    removeDatabaseFile();
    await openAppDatabase();
    expect(await queryScalar<number>('PRAGMA user_version')).toBe(130);
  });
});
