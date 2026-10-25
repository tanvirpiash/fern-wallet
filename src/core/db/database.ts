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
 * - `transaction(async (tx) => …)` passes a handle: only what runs through `tx` is part of the transaction. Writes
 *   and reads through `appDb` (the module-level functions) from elsewhere wait until it ended, so an unrelated write
 *   is never rolled back with it and no read sees its uncommitted rows (see `appDb`).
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

// ---------------------------------------------------------------- handles

/**
 * Reads and writes the database: `appDb` (= the module-level `queryAll`, `execute`, … below) or the handle
 * `transaction` passes to its function (`tx`), whose reads and writes are part of that transaction.
 */
export interface Db {
  queryAll<T = Row>(sql: string, params?: Params): Promise<T[]>;
  queryFirst<T = Row>(sql: string, params?: Params): Promise<T | null>;
  /** The first column of the first row (`SELECT COUNT(*) …`, `SELECT MAX(orderNum) …`). */
  queryScalar<T extends string | number | null>(sql: string, params?: Params): Promise<T | null>;
  /** The first column of every row (`SELECT id FROM …`). */
  queryColumn<T>(sql: string, params?: Params): Promise<T[]>;
  /** One write statement (`INSERT`/`UPDATE`/`DELETE`); announces its table. */
  execute(sql: string, params?: Params): Promise<void>;
  /** Runs `sql` once per row of positional `rows`, all or nothing; announces `table`. */
  executeMany(table: string, sql: string, rows: readonly SQLiteBindValue[][]): Promise<void>;
  /** Deletes every row of `tables`, all or nothing. */
  clearTables(tables: readonly string[]): Promise<void>;
  /** Runs `fn` in one transaction; on a transaction's handle `fn` simply becomes part of that transaction. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

// ---------------------------------------------------------------- statements on the connection

async function rawQueryAll<T>(sql: string, params: Params): Promise<T[]> {
  const b = bindNamed(sql, params);
  return getDb().getAllAsync<T>(b.sql, b.args);
}

async function rawQueryFirst<T>(sql: string, params: Params): Promise<T | null> {
  const b = bindNamed(sql, params);
  return (await getDb().getFirstAsync<T>(b.sql, b.args)) ?? null;
}

const WRITE_TABLE_RE =
  /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+[`"]?(\w+)/i;

/** Runs one write statement; the table it wrote (null when the statement names none). */
async function rawExecute(sql: string, params: Params): Promise<string | null> {
  const b = bindNamed(sql, params);
  await getDb().runAsync(b.sql, b.args);
  return WRITE_TABLE_RE.exec(sql)?.[1] ?? null;
}

async function rawExecuteMany(sql: string, rows: readonly SQLiteBindValue[][]): Promise<void> {
  const stmt = await getDb().prepareAsync(sql);
  try {
    for (const r of rows) await stmt.executeAsync(r);
  } finally {
    await stmt.finalizeAsync();
  }
}

async function rawClearTables(tables: readonly string[]): Promise<void> {
  for (const t of tables) await getDb().execAsync(`DELETE FROM \`${t}\``);
}

type Readers = Pick<Db, 'queryAll' | 'queryFirst' | 'queryScalar' | 'queryColumn'>;

/** The reads of a handle; each one first awaits `before()`. */
function readers(before: () => Promise<void>): Readers {
  const queryAll = async <T = Row>(sql: string, params: Params = {}): Promise<T[]> => {
    await before();
    return rawQueryAll<T>(sql, params);
  };
  const queryFirst = async <T = Row>(sql: string, params: Params = {}): Promise<T | null> => {
    await before();
    return rawQueryFirst<T>(sql, params);
  };
  return {
    queryAll,
    queryFirst,
    queryScalar: async <T extends string | number | null>(sql: string, params: Params = {}): Promise<T | null> => {
      const row = await queryFirst<Row>(sql, params);
      return row == null ? null : ((Object.values(row)[0] ?? null) as T | null);
    },
    queryColumn: async <T>(sql: string, params: Params = {}): Promise<T[]> => {
      const rows = await queryAll<Row>(sql, params);
      return rows.map((r) => Object.values(r)[0] as T);
    },
  };
}

// ---------------------------------------------------------------- transactions

interface RunningTransaction {
  /**
   * Legacy (a function without the `tx` parameter — the CSV importer): every `appDb` read / write joins it, also
   * unrelated ones, like before the handle existed.
   */
  readonly shared: boolean;
  /** resolves once it committed / rolled back */
  readonly ended: Promise<void>;
  readonly handle: Db;
}

/** The transaction that runs now (at most one: transactions and `appDb` writes are serialized). */
let running: RunningTransaction | null = null;

/** Write queue: one write (statement or transaction) at a time. */
let writeQueue: Promise<unknown> = Promise.resolve();

function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(fn, fn);
  writeQueue = result.catch(() => undefined);
  return result;
}

/** The running legacy transaction, which `appDb` calls join. */
function sharedTransaction(): RunningTransaction | null {
  return running?.shared === true ? running : null;
}

/** Waits until no (handle-based) transaction runs: its rows are only visible to its own handle once committed. */
async function outsideTransactions(): Promise<void> {
  for (let tx = running; tx != null && !tx.shared; tx = running) await tx.ended;
}

/** The `tx` of one transaction: its statements run inside it; using it after the transaction ended throws. */
function transactionHandle(state: { open: boolean; readonly tables: Set<string> }): Db {
  const assertOpen = async () => {
    if (!state.open) throw new Error('The transaction of this handle has ended (a write that was not awaited?).');
  };
  const wrote = (tables: Iterable<string>) => {
    for (const t of tables) state.tables.add(t.toLowerCase());
  };
  const handle: Db = {
    ...readers(assertOpen),
    async execute(sql, params = {}) {
      await assertOpen();
      const table = await rawExecute(sql, params);
      if (table != null) wrote([table]);
    },
    async executeMany(table, sql, rows) {
      await assertOpen();
      if (rows.length === 0) return;
      await rawExecuteMany(sql, rows);
      wrote([table]);
    },
    async clearTables(tables) {
      await assertOpen();
      await rawClearTables(tables);
      wrote(tables);
    },
    async transaction(fn) {
      await assertOpen();
      return fn(handle);
    },
  };
  return handle;
}

/**
 * BEGIN … COMMIT (ROLLBACK when `fn` throws) after the earlier writes. The tables it wrote are announced once it
 * ended: announced right away, the queries re-read rows that weren't committed yet — and kept showing them when the
 * transaction was rolled back — and refetched once per row (thousands of refetches during an import).
 */
function runTransaction<T>(fn: (tx: Db) => Promise<T>, shared: boolean): Promise<T> {
  return serialized(async () => {
    const state = { open: true, tables: new Set<string>() };
    let end: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => {
      end = resolve;
    });
    const tx: RunningTransaction = { shared, ended, handle: transactionHandle(state) };
    running = tx;
    try {
      await getDb().execAsync('BEGIN');
      try {
        const result = await fn(tx.handle);
        state.open = false;
        await getDb().execAsync('COMMIT');
        return result;
      } catch (e) {
        state.open = false;
        await getDb()
          .execAsync('ROLLBACK')
          .catch(() => undefined);
        throw e;
      }
    } finally {
      state.open = false;
      running = null;
      end();
      announce(state.tables);
    }
  });
}

// ---------------------------------------------------------------- the app's handle

/**
 * The database outside of a transaction. Its writes are serialized (one at a time, after a running transaction) and
 * announce their tables right away; its reads wait while a transaction runs — on one connection a read would see
 * that transaction's uncommitted rows (SQLite has no per-statement isolation within a connection), which may still
 * be rolled back.
 *
 * A function inside `transaction(async (tx) => …)` must read and write through `tx` (pass it down: the data / logic
 * functions take an optional `db: Db = appDb` last): an `appDb` call there would wait for its own transaction to end
 * (deadlock).
 */
export const appDb: Db = {
  ...readers(outsideTransactions),
  async execute(sql, params = {}) {
    const shared = sharedTransaction();
    if (shared != null) return shared.handle.execute(sql, params);
    const table = await serialized(() => rawExecute(sql, params));
    if (table != null) announce([table]);
  },
  async executeMany(table, sql, rows) {
    if (rows.length === 0) return;
    await appDb.transaction((tx) => tx.executeMany(table, sql, rows));
  },
  async clearTables(tables) {
    await appDb.transaction((tx) => tx.clearTables(tables));
  },
  /**
   * Runs `fn(tx)` in one transaction (all or nothing), after earlier writes; its tables are announced once it ended.
   * NOTE: a `fn` that declares no parameter is a legacy shared transaction (`RunningTransaction.shared`): only the
   * CSV importer still does that (tested in `database.test.ts`).
   */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    const shared = sharedTransaction();
    if (shared != null) return fn(shared.handle);
    return runTransaction(fn, fn.length === 0);
  },
};

// the module-level functions = `appDb`
export const queryAll: Db['queryAll'] = appDb.queryAll;
export const queryFirst: Db['queryFirst'] = appDb.queryFirst;
export const queryScalar: Db['queryScalar'] = appDb.queryScalar;
export const queryColumn: Db['queryColumn'] = appDb.queryColumn;
export const execute: Db['execute'] = appDb.execute;
export const executeMany: Db['executeMany'] = appDb.executeMany;
export const clearTables: Db['clearTables'] = appDb.clearTables;
export const transaction: Db['transaction'] = appDb.transaction;

// ---------------------------------------------------------------- change notifications

type TablesListener = (tables: ReadonlySet<string>) => void;
const listeners = new Set<TablesListener>();

/** Calls `listener` with the (lower-case) names of the tables each write touched. */
export function onTablesChanged(listener: TablesListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function announce(tables: Iterable<string>): void {
  const set = new Set(Array.from(tables, (t) => t.toLowerCase()));
  if (set.size === 0) return;
  for (const l of listeners) l(set);
}
