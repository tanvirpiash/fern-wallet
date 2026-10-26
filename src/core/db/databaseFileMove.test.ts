import fs from 'node:fs';
import path from 'node:path';
import * as SQLite from 'expo-sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MigrationTestHelper, migrationFrom } from '../../../test/db/MigrationTestHelper';
import { DB_NAME, databasesDirectory, getDb, openAppDatabase, queryScalar, setDatabaseForTests } from './database';
import { moveOldDatabaseFile, OLD_DB_NAME } from './databaseFileMove';

const SIDECARS = ['', '-wal', '-shm', '-journal'];
const file = (name: string): string => path.join(databasesDirectory(), name);
const exists = (name: string): boolean => fs.existsSync(file(name));

function removeFiles(): void {
  for (const name of [DB_NAME, OLD_DB_NAME]) {
    for (const suffix of SIDECARS) fs.rmSync(file(name) + suffix, { force: true, recursive: true });
  }
}

/** An account row with the columns of whatever schema `db` has (NOT NULL ones get 0 / ''). */
function insertAccount(db: SQLite.SQLiteDatabase, id: string, name: string): void {
  const columns = db
    .getAllSync<{ name: string; type: string; notnull: number }>('PRAGMA table_info(accounts)')
    .map((c) => ({ name: c.name, type: c.type, notNull: c.notnull === 1 }));
  const value = (c: (typeof columns)[number]): SQLite.SQLiteBindValue => {
    if (c.name === 'name') return name;
    if (c.name === 'id') return id;
    if (!c.notNull) return null;
    return c.type === 'TEXT' ? '' : 0;
  };
  db.runSync(
    `INSERT INTO accounts (${columns.map((c) => c.name).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map(value),
  );
}

function accountNames(name: string): string[] {
  const db = SQLite.openDatabaseSync(name, { useNewConnection: true }, databasesDirectory());
  try {
    return db.getAllSync<{ name: string }>('SELECT name FROM accounts ORDER BY name').map((r) => r.name);
  } finally {
    db.closeSync();
  }
}

describe('moving the database file to its Fern name (installs up to v1.4.1)', () => {
  let helper: MigrationTestHelper;

  beforeEach(() => {
    setDatabaseForTests(null);
    fs.mkdirSync(databasesDirectory(), { recursive: true });
    removeFiles();
    helper = new MigrationTestHelper('AppDatabase', [migrationFrom(121)]);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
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
    removeFiles();
  });

  it('the first start after the update moves the old file: same rows, version and identity hash; no old files left', async () => {
    const old = helper.createDatabase(OLD_DB_NAME, 130);
    old.close();
    const raw = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(raw, 'a1', 'Cash');
    const hash = raw.getFirstSync<{ identity_hash: string }>('SELECT identity_hash FROM room_master_table');
    raw.closeSync();

    const db = await openAppDatabase();
    helper.validate(db, 130);
    expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Cash');
    expect(await queryScalar<string>('SELECT identity_hash FROM room_master_table')).toBe(hash?.identity_hash);
    expect(exists(DB_NAME)).toBe(true);
    for (const suffix of SIDECARS) expect(exists(OLD_DB_NAME + suffix), suffix).toBe(false);
  });

  it('an old file at an older schema is moved, then migrated to 130', async () => {
    helper.createDatabase(OLD_DB_NAME, 121).close();
    const raw = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(raw, 'a1', 'Bank');
    raw.closeSync();

    const db = await openAppDatabase();
    helper.validate(db, 130);
    expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Bank');
    expect(exists(OLD_DB_NAME)).toBe(false);
  });

  it('rows still only in the old WAL file (not checkpointed) are moved too', async () => {
    helper.createDatabase(OLD_DB_NAME, 130).close();
    const writer = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    writer.execSync('PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;');
    insertAccount(writer, 'a1', 'Cash');
    insertAccount(writer, 'a2', 'Wallet');
    expect(fs.statSync(file(`${OLD_DB_NAME}-wal`)).size).toBeGreaterThan(0);

    expect(await moveOldDatabaseFile(databasesDirectory(), DB_NAME)).toBe(DB_NAME);
    writer.closeSync();
    expect(accountNames(DB_NAME)).toEqual(['Cash', 'Wallet']);
  });

  it('an interrupted move (old file still there, a partial copy next to it) moves again from the old file', async () => {
    helper.createDatabase(OLD_DB_NAME, 130).close();
    const raw = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(raw, 'a1', 'Cash');
    raw.closeSync();
    // crash in the middle of VACUUM INTO: a truncated copy and a stale journal
    fs.writeFileSync(file(DB_NAME), fs.readFileSync(file(OLD_DB_NAME)).subarray(0, 1024));
    fs.writeFileSync(file(`${DB_NAME}-journal`), 'stale');

    await openAppDatabase();
    expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Cash');
    expect(exists(OLD_DB_NAME)).toBe(false);
    expect(exists(`${DB_NAME}-journal`)).toBe(false);
  });

  it('a crash after a complete copy but before the old file was deleted: the old file still wins', async () => {
    helper.createDatabase(OLD_DB_NAME, 130).close();
    const raw = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(raw, 'a1', 'Cash');
    raw.closeSync();
    fs.copyFileSync(file(OLD_DB_NAME), file(DB_NAME));
    // (the copy is never used before the old file is gone, so the old file is the newest data)
    const again = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(again, 'a2', 'Savings');
    again.closeSync();

    await openAppDatabase();
    expect(accountNames(DB_NAME)).toEqual(['Cash', 'Savings']);
    expect(exists(OLD_DB_NAME)).toBe(false);
  });

  it('a move that fails keeps the old file and opens it; the next start moves it', async () => {
    helper.createDatabase(OLD_DB_NAME, 130).close();
    const raw = SQLite.openDatabaseSync(OLD_DB_NAME, { useNewConnection: true }, databasesDirectory());
    insertAccount(raw, 'a1', 'Cash');
    raw.closeSync();
    // the new name can't be written (stands in for a full disk)
    fs.mkdirSync(path.join(file(DB_NAME), 'blocked'), { recursive: true });

    expect(await moveOldDatabaseFile(databasesDirectory(), DB_NAME)).toBe(OLD_DB_NAME);
    expect(console.warn).toHaveBeenCalled();
    await openAppDatabase();
    expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Cash');
    expect(exists(OLD_DB_NAME)).toBe(true);

    await getDb().closeAsync();
    setDatabaseForTests(null);
    fs.rmSync(file(DB_NAME), { recursive: true });
    await openAppDatabase();
    expect(await queryScalar<string>('SELECT name FROM accounts')).toBe('Cash');
    expect(exists(OLD_DB_NAME)).toBe(false);
  });

  it('nothing to move: a new install and an already moved database are left alone', async () => {
    expect(await moveOldDatabaseFile(databasesDirectory(), DB_NAME)).toBe(DB_NAME);
    expect(exists(DB_NAME)).toBe(false);

    helper.createDatabase(DB_NAME, 130).close();
    const before = fs.readFileSync(file(DB_NAME));
    expect(await moveOldDatabaseFile(databasesDirectory(), DB_NAME)).toBe(DB_NAME);
    expect(fs.readFileSync(file(DB_NAME))).toEqual(before);
  });

  it('a leftover old sidecar without its database file is ignored', async () => {
    helper.createDatabase(DB_NAME, 130).close();
    fs.writeFileSync(file(`${OLD_DB_NAME}-wal`), 'leftover');
    await openAppDatabase();
    expect(await queryScalar<number>('PRAGMA user_version')).toBe(130);
  });
});
