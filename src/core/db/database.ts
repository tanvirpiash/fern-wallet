/**
 * The app database on expo-sqlite: `fernwallet.db` in the app's `databases/` directory (Room's directory), schema
 * version 130. Up to v1.4.1 the file had another name; the first start moves it (`databaseFileMove.ts`).
 *
 * - `openAppDatabase()` opens it once (idempotent) and brings it to the current schema: creates it on first start,
 *   otherwise walks `migrations` by `PRAGMA user_version`, then checks the tables against the schema. It also keeps
 *   Room's `room_master_table` identity hash (the schema stays Room-compatible).
 * - Queries keep the Kotlin app's SQL with `:name` parameters (a list argument expands to `(:ids_0, :ids_1, …)`).
 * - Writes are serialized and announce the tables they touch (`onTablesChanged`), which drives screen refreshes;
 *   a `transaction` announces its tables once it committed / rolled back.
 * - `transaction(async (tx) => …)` passes a handle: only what runs through `tx` is part of the transaction. Writes
 *   and reads through `appDb` (the module-level functions) from elsewhere wait until it ended, so an unrelated write
 *   is never rolled back with it and no read sees its uncommitted rows (see `appDb`). A module-level call made inside
 *   a transaction's function fails fast with a `TransactionMisuseError` instead of waiting for it forever.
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
import { moveOldDatabaseFile } from './databaseFileMove';
import { migrations as appMigrations, type Migration, type MigrationDb } from './migrations';
import { schema130 } from './schema/schema130';
import { FERN_INDEXES } from './fernIndexes';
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

export const DB_NAME = 'fernwallet.db';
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
      const name = await moveOldDatabaseFile(databasesDirectory(), DB_NAME);
      db = await openDatabaseAsync(name, {}, databasesDirectory());
      // WAL + NORMAL (Android's and Room's default): a write no longer fsyncs a rollback journal several times, and
      // reads don't wait for its journal; a crash keeps every commit (only a power cut may lose the last one)
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = OFF;');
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
    createFernIndexes(db, schema);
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
  createFernIndexes(db, schema);
}

/** The indexes behind the hot queries (`FERN_INDEXES`), created when missing (after the schema checks). */
function createFernIndexes(db: SQLiteDatabase, schema: Omit<DbSchema, 'tables'>): void {
  // only on the current schema (migration tests open older ones)
  if (schema.version !== currentSchema.version) return;
  db.withTransactionSync(() => {
    for (const sql of FERN_INDEXES) db.execSync(sql);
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
  /**
   * Announces `tables` as written without a statement: names that stand for part of a table, which only its writer
   * can tell changed (exchange rates' "rates in use"). In a transaction, announced with its other tables at the end.
   */
  touched(tables: readonly string[]): void;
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

/** `INSERT … VALUES (?,…,?) …`: the part before the row's placeholders, the placeholders, the rest (`ON CONFLICT …`). */
const SINGLE_ROW_INSERT_RE = /^(\s*(?:INSERT|REPLACE)\b[\s\S]*?\bVALUES\s*)(\(\s*\?(?:\s*,\s*\?)*\s*\))([\s\S]*)$/i;
/** Bound parameters per statement (SQLite's limit is far higher; small statements prepare fast). */
const MAX_PARAMS_PER_STATEMENT = 900;

/**
 * Runs a single-row `INSERT … VALUES (?, …)` for every row as multi-row statements (`VALUES (…),(…)`): one native
 * call per chunk instead of per row (a backup restore writes thousands). Same result as row by row — a later row
 * conflicting with an earlier one of the same statement is handled in order. Other statements run row by row.
 */
async function rawExecuteMany(sql: string, rows: readonly SQLiteBindValue[][]): Promise<void> {
  const insert = SINGLE_ROW_INSERT_RE.exec(sql);
  const width = rows[0]?.length ?? 0;
  if (insert != null && width > 0 && rows.every((r) => r.length === width)) {
    const [, head, placeholders, tail] = insert as unknown as [string, string, string, string];
    const perStatement = Math.max(1, Math.floor(MAX_PARAMS_PER_STATEMENT / width));
    for (let i = 0; i < rows.length; i += perStatement) {
      const chunk = rows.slice(i, i + perStatement);
      await getDb().runAsync(`${head}${Array(chunk.length).fill(placeholders).join(',')}${tail}`, chunk.flat());
    }
    return;
  }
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

/** The reads of a handle; each one runs through `around` (a check, or waiting for its turn). */
function readers(around: <T>(read: () => Promise<T>) => Promise<T>): Readers {
  const queryAll = <T = Row>(sql: string, params: Params = {}): Promise<T[]> =>
    around(() => rawQueryAll<T>(sql, params));
  const queryFirst = <T = Row>(sql: string, params: Params = {}): Promise<T | null> =>
    around(() => rawQueryFirst<T>(sql, params));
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
  /** resolves once it committed / rolled back */
  readonly ended: Promise<void>;
  readonly handle: Db;
  /** true while `fn` runs its synchronous part (up to its first `await`) */
  inSyncPart: boolean;
  /** when it last ran a statement (`Date.now()`): a transaction waiting on itself makes no progress */
  lastActivity: number;
}

/** The transaction that runs now (at most one: transactions and `appDb` writes are serialized). */
let running: RunningTransaction | null = null;

/** Write queue: one write (statement or transaction) at a time. */
let writeQueue: Promise<unknown> = Promise.resolve();

/**
 * An `appDb` call that waited this long on a transaction that ran no statement meanwhile fails (a deadlock: the
 * call was made inside the transaction's function instead of through its `tx`).
 */
let transactionWaitLimitMs = 10_000;

/** Dev / tests: V8's async stack traces show whether a call comes from inside the transaction's function. */
let detectByStack =
  (globalThis as { __DEV__?: boolean }).__DEV__ === true ||
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITEST != null;

/** Tests: a shorter wait limit (`test/db/inMemoryDb.ts`), the stack check off (to test the wait limit). */
export function configureTransactionChecks(options: { waitLimitMs?: number; detectByStack?: boolean }): void {
  if (options.waitLimitMs != null) transactionWaitLimitMs = options.waitLimitMs;
  if (options.detectByStack != null) detectByStack = options.detectByStack;
}

/** An `appDb` call made inside a transaction's own function: it would wait for that transaction forever. */
export class TransactionMisuseError extends Error {
  override readonly name = 'TransactionMisuseError';
}

const MISUSE =
  'a module-level database call (appDb / queryAll / execute / a data function without `tx`) inside ' +
  '`transaction(async (tx) => …)` waits for that transaction to end — pass `tx` down instead';

function misuse(detail: string): TransactionMisuseError {
  const e = new TransactionMisuseError(`${detail}: ${MISUSE}`);
  console.error(e);
  return e;
}

/** Named frame that marks a transaction's function in a stack trace. */
async function fernDbTransactionScope<T>(fn: (tx: Db) => Promise<T>, handle: Db): Promise<T> {
  return await fn(handle);
}

/** Fails fast when an `appDb` call obviously comes from inside the running transaction's function. */
function assertOutsideTransaction(): void {
  const tx = running;
  if (tx == null) return;
  if (tx.inSyncPart) throw misuse('Called while the transaction function started');
  if (!detectByStack) return;
  const errorType = Error as { stackTraceLimit?: number };
  const limit = errorType.stackTraceLimit;
  errorType.stackTraceLimit = Infinity;
  const stack = new Error('probe').stack ?? '';
  errorType.stackTraceLimit = limit;
  if (stack.includes(fernDbTransactionScope.name)) throw misuse('Called from inside the transaction function');
}

/**
 * `work` (an `appDb` call that waits for its turn); it fails with a [TransactionMisuseError] when it is still waiting
 * after `transactionWaitLimitMs` of a transaction running no statement — instead of hanging forever.
 */
function watched<T>(work: (isAbandoned: () => boolean, started: () => void) => Promise<T>): Promise<T> {
  if (running == null)
    return work(
      () => false,
      () => undefined,
    );
  let abandoned = false;
  let begun = false;
  const result = work(
    () => abandoned,
    () => {
      begun = true;
    },
  );
  return new Promise<T>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = (ms: number) => {
      timer = setTimeout(() => {
        const tx = running;
        if (begun || tx == null) return;
        const idle = Date.now() - tx.lastActivity;
        if (idle < transactionWaitLimitMs) return arm(transactionWaitLimitMs - idle);
        abandoned = true;
        reject(misuse(`Waited ${transactionWaitLimitMs} ms for a transaction that made no progress`));
      }, ms);
    };
    arm(transactionWaitLimitMs);
    result.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

const ABANDONED = 'abandoned (waited too long for a transaction)';

/** Runs `fn` after every earlier write (one write at a time); fails instead of hanging on a stuck transaction. */
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  return watched((isAbandoned, started) => {
    const run = async () => {
      if (isAbandoned()) throw new Error(ABANDONED);
      started();
      return fn();
    };
    const result = writeQueue.then(run, run);
    writeQueue = result.catch(() => undefined);
    return result;
  });
}

/** A read after the running transaction (its rows are only visible to its own handle until committed). */
function afterTransactions<T>(read: () => Promise<T>): Promise<T> {
  assertOutsideTransaction();
  return watched(async (isAbandoned, started) => {
    for (let tx = running; tx != null; tx = running) await tx.ended;
    if (isAbandoned()) throw new Error(ABANDONED);
    started();
    return read();
  });
}

/** The `tx` of one transaction: its statements run inside it; using it after the transaction ended throws. */
function transactionHandle(state: { open: boolean; readonly tables: Set<string> }, tx: () => RunningTransaction): Db {
  const assertOpen = () => {
    if (!state.open) throw new Error('The transaction of this handle has ended (a write that was not awaited?).');
  };
  /** runs a statement of the transaction (keeps the watchdog quiet while it makes progress) */
  const step = async <T>(statement: () => Promise<T>): Promise<T> => {
    assertOpen();
    tx().lastActivity = Date.now();
    try {
      return await statement();
    } finally {
      tx().lastActivity = Date.now();
    }
  };
  const wrote = (tables: Iterable<string>) => {
    for (const t of tables) state.tables.add(t.toLowerCase());
  };
  const handle: Db = {
    ...readers(step),
    async execute(sql, params = {}) {
      const table = await step(() => rawExecute(sql, params));
      if (table != null) wrote([table]);
    },
    async executeMany(table, sql, rows) {
      assertOpen();
      if (rows.length === 0) return;
      await step(() => rawExecuteMany(sql, rows));
      wrote([table]);
    },
    async clearTables(tables) {
      await step(() => rawClearTables(tables));
      wrote(tables);
    },
    touched(tables) {
      assertOpen();
      wrote(tables);
    },
    async transaction(fn) {
      assertOpen();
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
function runTransaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  return serialized(async () => {
    const state = { open: true, tables: new Set<string>() };
    let end: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => {
      end = resolve;
    });
    const tx: RunningTransaction = {
      ended,
      handle: transactionHandle(state, () => tx),
      inSyncPart: false,
      lastActivity: Date.now(),
    };
    running = tx;
    try {
      await getDb().execAsync('BEGIN');
      tx.lastActivity = Date.now();
      try {
        let work: Promise<T>;
        tx.inSyncPart = true;
        try {
          work = fernDbTransactionScope(fn, tx.handle);
        } finally {
          tx.inSyncPart = false;
        }
        const result = await work;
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
 * functions take an optional `db: Db = appDb` last): an `appDb` call there would wait for its own transaction to end.
 * Such a call fails with a [TransactionMisuseError] instead of hanging: at once when it is made in the function's
 * synchronous part (or, in dev / tests, anywhere inside it: async stack traces), else once it has waited
 * `transactionWaitLimitMs` on a transaction that ran no statement meanwhile.
 */
export const appDb: Db = {
  ...readers(afterTransactions),
  async execute(sql, params = {}) {
    assertOutsideTransaction();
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
  touched(tables) {
    announce(tables);
  },
  /** Runs `fn(tx)` in one transaction (all or nothing), after earlier writes; its tables are announced once it ended. */
  async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    assertOutsideTransaction();
    return runTransaction(fn);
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

/** How often each (lower-case) table was announced as written; bumped before the listeners run. */
const tableVersions = new Map<string, number>();

/** A number that changes whenever a write to `table` is announced (keys of cached reads: `readCache`). */
export function tableVersion(table: string): number {
  return tableVersions.get(table.toLowerCase()) ?? 0;
}

function announce(tables: Iterable<string>): void {
  const set = new Set(Array.from(tables, (t) => t.toLowerCase()));
  if (set.size === 0) return;
  for (const t of set) tableVersions.set(t, (tableVersions.get(t) ?? 0) + 1);
  for (const l of listeners) l(set);
}
