/**
 * The app database on expo-sqlite: `ivywallet.db` in the app's `databases/` directory (where the Kotlin app's Room
 * database lives, so an install over the Kotlin build keeps its data), schema version 130.
 *
 * - `openAppDatabase()` opens it once (idempotent) and brings it to the current schema: creates it on first start,
 *   otherwise walks `migrations` by `PRAGMA user_version`, then checks the tables against the schema. It also keeps
 *   Room's `room_master_table` identity hash, so the Kotlin build can still open the file.
 * - Queries keep the Kotlin app's SQL with `:name` parameters (a list argument expands to `(:ids_0, :ids_1, …)`).
 * - Writes are serialized and announce the tables they touch (`onTablesChanged`), which drives screen refreshes;
 *   a `transaction` announces its tables once it committed / rolled back.
 *   NOTE: expo-sqlite's `addDatabaseChangeListener` isn't used: it fires once per row (floods during a backup
 *   import) and SQLite's update hook skips `DELETE FROM t` without a WHERE clause.
 */
import {
  defaultDatabaseDirectory,
  openDatabaseAsync,
  openDatabaseSync,
  type SQLiteBindValue,
  type SQLiteDatabase,
} from 'expo-sqlite';
import { migrations as appMigrations, type Migration, type MigrationDb } from './migrations';
import { schema130 } from './schema/schema130';
import { describeTable, readTableInfo, tableMatches } from './tableInfo';

export interface DbSchema {
  readonly version: number;
  readonly identityHash: string;
  /** `CREATE TABLE IF NOT EXISTS …` statements from Room's exported schema JSON */
  readonly createSql: readonly string[];
  readonly tables: readonly { tableName: string; createSql: string; columns: readonly string[] }[];
}

export type Row = Record<string, unknown>;
export type Params = Record<string, unknown>;

export const DB_NAME = 'ivywallet.db';
export const currentSchema: DbSchema = schema130;

/** `/data/data/<pkg>/databases` (Room's directory, sibling of `files/`); expo-sqlite's default is `files/SQLite`. */
export function databasesDirectory(): string {
  return String(defaultDatabaseDirectory).replace(/\/files\/SQLite\/?$/, '/databases');
}

// ---------------------------------------------------------------- open

let database: SQLiteDatabase | null = null;
let opening: Promise<SQLiteDatabase> | null = null;

/** Opens the app database once and migrates it to `currentSchema`. */
export function openAppDatabase(): Promise<SQLiteDatabase> {
  if (database != null) return Promise.resolve(database);
  opening ??= (async () => {
    let db: SQLiteDatabase | null = null;
    try {
      db = await openDatabaseAsync(DB_NAME, {}, databasesDirectory());
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      prepareDatabase(db);
      database = db;
      return db;
    } catch (e) {
      opening = null;
      // "Try again" opens a new connection: don't leave this one open next to it
      await db?.closeAsync().catch(() => undefined);
      throw e;
    }
  })();
  return opening;
}

/** Uses `db` as the app database (tests: an in-memory database). */
export function setDatabaseForTests(db: SQLiteDatabase | null): void {
  database = db;
  opening = null;
}

/** The open app database; `openAppDatabase()` must have completed. */
export function getDb(): SQLiteDatabase {
  if (database == null) throw new Error('The database is not open yet (await openAppDatabase()).');
  return database;
}

class SchemaMismatchError extends Error {
  override readonly name = 'SchemaMismatchError';
}

/**
 * Brings `db` to `schema.version` (synchronously, in one transaction): creates the tables on a new database,
 * otherwise runs the migration chain and validates the tables like Room's `onValidateSchema` (throws on a mismatch;
 * the transaction rolls back and the database keeps its old version).
 */
export function prepareDatabase(
  db: SQLiteDatabase,
  schema: Omit<DbSchema, 'tables'> = currentSchema,
  migrations: readonly Migration[] = appMigrations,
): void {
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  const writeIdentityHash = () => {
    db.execSync('CREATE TABLE IF NOT EXISTS room_master_table (id INTEGER PRIMARY KEY,identity_hash TEXT)');
    db.runSync('INSERT OR REPLACE INTO room_master_table (id,identity_hash) VALUES(42, ?)', [schema.identityHash]);
  };
  if (version === schema.version) {
    writeIdentityHash();
    return;
  }
  const migrationDb: MigrationDb = {
    exec: (sql, args) => {
      if (args && args.length > 0) db.runSync(sql, args);
      else db.execSync(sql);
    },
    all: (sql, args) => db.getAllSync<Row>(sql, args ?? []),
  };
  db.withTransactionSync(() => {
    if (version === 0) {
      const wasEmpty = hasEmptySchema(db);
      for (const sql of schema.createSql) db.execSync(sql);
      // a version-0 database that already had tables (pre-populated) must match the schema
      if (!wasEmpty) assertSchema(db, schema, 'Pre-packaged database has an invalid schema');
    } else {
      let current = version;
      while (current < schema.version) {
        const step = migrations
          .filter((m) => m.from === current && m.to <= schema.version)
          .sort((a, b) => b.to - a.to)[0];
        if (step == null) {
          throw new Error(`A migration from ${current} to ${schema.version} was required but not found.`);
        }
        step.migrate(migrationDb);
        current = step.to;
      }
      assertSchema(db, schema, "Migration didn't properly handle");
    }
    writeIdentityHash();
    db.execSync(`PRAGMA user_version = ${schema.version}`);
  });
}

function hasEmptySchema(db: SQLiteDatabase): boolean {
  return (
    (db.getFirstSync<{ n: number }>("SELECT count(*) AS n FROM sqlite_master WHERE name != 'android_metadata'")?.n ??
      0) === 0
  );
}

/** Compares every table with the one `schema.createSql` creates (on a scratch in-memory database). */
function assertSchema(db: SQLiteDatabase, schema: Pick<DbSchema, 'createSql'>, message: string): void {
  const scratch = openDatabaseSync(':memory:');
  try {
    for (const sql of schema.createSql) scratch.execSync(sql);
    const tables = scratch
      .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((it) => it.name)
      .filter((name) => !name.startsWith('sqlite_'));
    for (const tableName of tables) {
      const expected = readTableInfo(scratch, tableName);
      const found = readTableInfo(db, tableName);
      if (!tableMatches(expected, found)) {
        throw new SchemaMismatchError(
          `${message}: ${tableName}(${tableName}).\n Expected:\n${describeTable(expected)}\n Found:\n${describeTable(found)}`,
        );
      }
    }
  } finally {
    scratch.closeSync();
  }
}

// ---------------------------------------------------------------- parameters

/** Converts an argument to its column value (booleans → 0/1; js-joda values are converted by the callers). */
export function bindValue(v: unknown): SQLiteBindValue {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as SQLiteBindValue;
}

/** `:name` → `params[':name']`; a list expands to `:name_0, :name_1, …` (an empty list to `NULL`). */
export function bindNamed(sql: string, params: Params): { sql: string; args: Record<string, SQLiteBindValue> } {
  const args: Record<string, SQLiteBindValue> = {};
  const out = sql.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (m, name: string) => {
    if (!(name in params)) return m;
    const v = params[name];
    if (Array.isArray(v)) {
      if (v.length === 0) return 'NULL';
      return v
        .map((item, i) => {
          args[`:${name}_${i}`] = bindValue(item);
          return `:${name}_${i}`;
        })
        .join(', ');
    }
    args[`:${name}`] = bindValue(v);
    return `:${name}`;
  });
  return { sql: out, args };
}

// ---------------------------------------------------------------- reads

export async function queryAll<T = Row>(sql: string, params: Params = {}): Promise<T[]> {
  const b = bindNamed(sql, params);
  return getDb().getAllAsync<T>(b.sql, b.args);
}

export async function queryFirst<T = Row>(sql: string, params: Params = {}): Promise<T | null> {
  const b = bindNamed(sql, params);
  return (await getDb().getFirstAsync<T>(b.sql, b.args)) ?? null;
}

/** The first column of the first row (`SELECT COUNT(*) …`, `SELECT MAX(orderNum) …`). */
export async function queryScalar<T extends string | number | null>(
  sql: string,
  params: Params = {},
): Promise<T | null> {
  const row = await queryFirst<Row>(sql, params);
  return row == null ? null : ((Object.values(row)[0] ?? null) as T | null);
}

/** The first column of every row (`SELECT id FROM …`). */
export async function queryColumn<T>(sql: string, params: Params = {}): Promise<T[]> {
  const rows = await queryAll<Row>(sql, params);
  return rows.map((r) => Object.values(r)[0] as T);
}

// ---------------------------------------------------------------- writes

let writeQueue: Promise<unknown> = Promise.resolve();
/** >0 while a `transaction` runs: its writes don't queue behind it (SQLite has no nested BEGIN). */
let transactionDepth = 0;

/** Runs `fn` after every earlier write (one write at a time). */
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  if (transactionDepth > 0) return fn();
  const result = writeQueue.then(fn, fn);
  writeQueue = result.catch(() => undefined);
  return result;
}

const WRITE_TABLE_RE =
  /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+[`"]?(\w+)/i;

/** One write statement (`INSERT`/`UPDATE`/`DELETE`); announces its table. */
export async function execute(sql: string, params: Params = {}): Promise<void> {
  const b = bindNamed(sql, params);
  await serialized(() => getDb().runAsync(b.sql, b.args));
  const table = WRITE_TABLE_RE.exec(sql)?.[1];
  if (table) notifyTablesChanged([table]);
}

/** Runs `sql` once per row of positional `rows` in one transaction; announces `table`. */
export async function executeMany(table: string, sql: string, rows: readonly SQLiteBindValue[][]): Promise<void> {
  if (rows.length === 0) return;
  await serialized(async () => {
    const db = getDb();
    const stmt = await db.prepareAsync(sql);
    try {
      const run = async () => {
        for (const r of rows) await stmt.executeAsync(r);
      };
      if (transactionDepth > 0) await run();
      else await db.withTransactionAsync(run);
    } finally {
      await stmt.finalizeAsync();
    }
  });
  notifyTablesChanged([table]);
}

/** Deletes every row of `tables` (one transaction). */
export async function clearTables(tables: readonly string[]): Promise<void> {
  await serialized(async () => {
    const db = getDb();
    const run = async () => {
      for (const t of tables) await db.execAsync(`DELETE FROM \`${t}\``);
    };
    if (transactionDepth > 0) await run();
    else await db.withTransactionAsync(run);
  });
  notifyTablesChanged(tables);
}

/**
 * Runs `fn` in one transaction, after earlier writes; its writes are committed (or rolled back) together. The tables
 * it wrote are announced once it ended: announced right away, the queries re-read rows that weren't committed yet
 * (same connection) — and kept showing them when the transaction was rolled back — and refetched once per row
 * (thousands of refetches during a CSV import).
 */
export function transaction<T>(fn: () => Promise<T>): Promise<T> {
  if (transactionDepth > 0) return fn();
  return serialized(async () => {
    const db = getDb();
    await db.execAsync('BEGIN');
    transactionDepth++;
    try {
      const result = await fn();
      transactionDepth--;
      await db.execAsync('COMMIT');
      return result;
    } catch (e) {
      transactionDepth--;
      await db.execAsync('ROLLBACK');
      throw e;
    } finally {
      announcePending();
    }
  });
}

// ---------------------------------------------------------------- change notifications

type TablesListener = (tables: ReadonlySet<string>) => void;
const listeners = new Set<TablesListener>();

/** Calls `listener` with the (lower-case) names of the tables each write touched. */
export function onTablesChanged(listener: TablesListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tables written inside the running `transaction`, announced when it ends. */
const pendingTables = new Set<string>();

export function notifyTablesChanged(tables: Iterable<string>): void {
  const set = new Set(Array.from(tables, (t) => t.toLowerCase()));
  if (set.size === 0) return;
  if (transactionDepth > 0) {
    for (const t of set) pendingTables.add(t);
    return;
  }
  for (const l of listeners) l(set);
}

function announcePending(): void {
  if (pendingTables.size === 0) return;
  const tables = new Set(pendingTables);
  pendingTables.clear();
  for (const l of listeners) l(tables);
}
