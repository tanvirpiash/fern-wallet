/**
 * `expo-sqlite` on Node's built-in `node:sqlite` (unit tests only; aliased in vitest.config.mts).
 *
 * Covers the subset the app uses (`src/android/room/Room.ts`, `src/android/content/Context.ts`) with expo-sqlite's
 * semantics:
 *  - params: one array (positional), one object (named, keys carry their prefix `:id` / `$id` / `@id`) or variadic;
 *    booleans bind as 0/1, `undefined` as NULL, `Uint8Array`/`ArrayBuffer` as BLOB;
 *  - integral numbers bind as INTEGER, other numbers as REAL (expo-sqlite's Android `normalizeBindParam`);
 *  - rows are plain objects keyed by column name; `runAsync` → `{ changes, lastInsertRowId }`;
 *  - `withTransaction*` = BEGIN / task / COMMIT, ROLLBACK on error.
 * Database files live under a per-worker temp root (`defaultDatabaseDirectory` = `<root>/files/SQLite`, like
 * Android's `/data/user/0/<pkg>/files/SQLite`); `:memory:` opens an in-memory database.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { threadId } from 'node:worker_threads';

export type SQLiteBindValue = string | number | null | boolean | Uint8Array;
export type SQLiteBindParams = Record<string, SQLiteBindValue> | SQLiteBindValue[];
export type SQLiteVariadicBindParams = SQLiteBindValue[];
export interface SQLiteRunResult {
  lastInsertRowId: number;
  changes: number;
}
export interface SQLiteOpenOptions {
  enableChangeListener?: boolean;
  useNewConnection?: boolean;
  finalizeUnusedStatementsBeforeClosing?: boolean;
}

/** Per-worker app sandbox root, shared with the `expo-file-system` stub (`/data/user/0/<pkg>` on Android). */
const SANDBOXES_DIR = path.join(os.tmpdir(), 'fern-wallet-test');
export const testSandboxRoot: string = path.join(SANDBOXES_DIR, `${process.pid}-${threadId}`);

// Vitest workers may be terminated without an 'exit' event: remove sandboxes left behind by dead processes.
for (const entry of fs.existsSync(SANDBOXES_DIR) ? fs.readdirSync(SANDBOXES_DIR) : []) {
  const pid = Number.parseInt(entry, 10);
  let alive = false;
  try {
    process.kill(pid, 0);
    alive = true;
  } catch (e) {
    alive = (e as { code?: string }).code === 'EPERM';
  }
  if (!alive) fs.rmSync(path.join(SANDBOXES_DIR, entry), { recursive: true, force: true });
}
fs.mkdirSync(testSandboxRoot, { recursive: true });
process.once('exit', () => {
  try {
    fs.rmSync(testSandboxRoot, { recursive: true, force: true });
  } catch {
    // ignored
  }
});

export const defaultDatabaseDirectory: string = path.join(testSandboxRoot, 'files', 'SQLite');

function createDatabasePath(databaseName: string, directory?: string): string {
  if (databaseName === ':memory:') return databaseName;
  const dir = (directory ?? defaultDatabaseDirectory).replace(/^file:\/\//, '').replace(/\/*$/, '');
  return `${dir}/${databaseName.replace(/^\/+/, '')}`;
}

function toSqlValue(value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1n : 0n;
  if (typeof value === 'number') {
    // expo-sqlite (Android): JS numbers arrive as doubles; integral ones bind as INTEGER.
    return Number.isInteger(value) && Number.isSafeInteger(value) ? BigInt(value) : value;
  }
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return value as SQLInputValue;
}

/** expo-sqlite `normalizeParams`: variadic / array → positional, object → named. */
function normalizeParams(
  params: unknown[],
): { positional: SQLInputValue[] } | { named: Record<string, SQLInputValue> } {
  let bindParams: unknown = params.length > 1 ? params : params[0];
  if (bindParams == null) bindParams = [];
  if (typeof bindParams !== 'object' || bindParams instanceof ArrayBuffer || ArrayBuffer.isView(bindParams)) {
    bindParams = [bindParams];
  }
  if (Array.isArray(bindParams)) return { positional: bindParams.map(toSqlValue) };
  const named: Record<string, SQLInputValue> = {};
  for (const [key, value] of Object.entries(bindParams as Record<string, unknown>)) named[key] = toSqlValue(value);
  return { named };
}

function rowOf<T>(row: Record<string, unknown> | undefined): T | null {
  return row === undefined ? null : ({ ...row } as T);
}

function runStatement(
  stmt: StatementSync,
  params: unknown[],
): { rows: Record<string, unknown>[]; result: SQLiteRunResult } {
  const p = normalizeParams(params);
  const bind: SQLInputValue[] = 'positional' in p ? p.positional : [p.named as unknown as SQLInputValue];
  if (stmt.columns().length > 0) {
    const rows = stmt.all(...bind) as Record<string, unknown>[];
    return { rows: rows.map((r) => ({ ...r })), result: { lastInsertRowId: 0, changes: 0 } };
  }
  const r = stmt.run(...bind);
  return { rows: [], result: { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) } };
}

type ExecuteResult<T> = SQLiteRunResult & {
  [Symbol.iterator](): IterableIterator<T>;
  [Symbol.asyncIterator](): AsyncIterableIterator<T>;
  next(): IteratorResult<T>;
  getFirstSync(): T | null;
  getAllSync(): T[];
  resetSync(): void;
  getFirstAsync(): Promise<T | null>;
  getAllAsync(): Promise<T[]>;
  resetAsync(): Promise<void>;
};

function executeResult<T>(rows: T[], result: SQLiteRunResult): ExecuteResult<T> {
  let i = 0;
  const next = (): IteratorResult<T> =>
    i < rows.length ? { value: rows[i++]!, done: false } : { value: undefined, done: true };
  const self: ExecuteResult<T> = {
    ...result,
    next,
    [Symbol.iterator]() {
      return {
        next,
        [Symbol.iterator]() {
          return this;
        },
      } as IterableIterator<T>;
    },
    [Symbol.asyncIterator]() {
      return {
        next: async () => next(),
        [Symbol.asyncIterator]() {
          return this;
        },
      } as AsyncIterableIterator<T>;
    },
    getFirstSync: () => rows[0] ?? null,
    getAllSync: () => rows.slice(i),
    resetSync: () => {
      i = 0;
    },
    getFirstAsync: async () => rows[0] ?? null,
    getAllAsync: async () => rows.slice(i),
    resetAsync: async () => {
      i = 0;
    },
  };
  return self;
}

export class SQLiteStatement {
  private finalized = false;

  constructor(private readonly stmt: StatementSync) {}

  private check(): StatementSync {
    if (this.finalized) throw new Error('Error: The statement has been finalized');
    return this.stmt;
  }

  executeSync<T>(...params: unknown[]): ExecuteResult<T> {
    const { rows, result } = runStatement(this.check(), params);
    return executeResult(rows as T[], result);
  }

  async executeAsync<T>(...params: unknown[]): Promise<ExecuteResult<T>> {
    return this.executeSync<T>(...params);
  }

  executeForRawResultSync<T>(...params: unknown[]): ExecuteResult<T> {
    const { rows, result } = runStatement(this.check(), params);
    return executeResult(rows.map((r) => Object.values(r)) as T[], result);
  }

  async executeForRawResultAsync<T>(...params: unknown[]): Promise<ExecuteResult<T>> {
    return this.executeForRawResultSync<T>(...params);
  }

  getColumnNamesSync(): string[] {
    return this.check()
      .columns()
      .map((c) => c.name);
  }

  async getColumnNamesAsync(): Promise<string[]> {
    return this.getColumnNamesSync();
  }

  finalizeSync(): void {
    this.finalized = true;
  }

  async finalizeAsync(): Promise<void> {
    this.finalizeSync();
  }
}

export class SQLiteDatabase {
  constructor(
    readonly databasePath: string,
    readonly options: SQLiteOpenOptions,
    readonly nativeDatabase: DatabaseSync,
  ) {}

  // ------------------------------------------------ sync

  isInTransactionSync(): boolean {
    return this.nativeDatabase.isTransaction;
  }

  closeSync(): void {
    if (this.nativeDatabase.isOpen) this.nativeDatabase.close();
  }

  execSync(source: string): void {
    this.nativeDatabase.exec(source);
  }

  prepareSync(source: string): SQLiteStatement {
    return new SQLiteStatement(this.nativeDatabase.prepare(source));
  }

  withTransactionSync(task: () => void): void {
    try {
      this.execSync('BEGIN');
      task();
      this.execSync('COMMIT');
    } catch (e) {
      try {
        this.execSync('ROLLBACK');
      } catch {
        // SQLite may already have rolled back; preserve the original error.
      }
      throw e;
    }
  }

  runSync(source: string, ...params: unknown[]): SQLiteRunResult {
    return runStatement(this.nativeDatabase.prepare(source), params).result;
  }

  getFirstSync<T>(source: string, ...params: unknown[]): T | null {
    return rowOf<T>(runStatement(this.nativeDatabase.prepare(source), params).rows[0]);
  }

  getAllSync<T>(source: string, ...params: unknown[]): T[] {
    return runStatement(this.nativeDatabase.prepare(source), params).rows as T[];
  }

  *getEachSync<T>(source: string, ...params: unknown[]): IterableIterator<T> {
    yield* this.getAllSync<T>(source, ...params);
  }

  serializeSync(): Uint8Array {
    throw new Error('serializeSync is not supported by the node:sqlite test stub');
  }

  // ------------------------------------------------ async

  async isInTransactionAsync(): Promise<boolean> {
    return this.isInTransactionSync();
  }

  async closeAsync(): Promise<void> {
    this.closeSync();
  }

  async execAsync(source: string): Promise<void> {
    this.execSync(source);
  }

  async prepareAsync(source: string): Promise<SQLiteStatement> {
    return this.prepareSync(source);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    try {
      await this.execAsync('BEGIN');
      await task();
      await this.execAsync('COMMIT');
    } catch (e) {
      try {
        await this.execAsync('ROLLBACK');
      } catch {
        // SQLite may already have rolled back; preserve the original error.
      }
      throw e;
    }
  }

  async withExclusiveTransactionAsync(task: (txn: SQLiteDatabase) => Promise<void>): Promise<void> {
    await this.withTransactionAsync(() => task(this));
  }

  async runAsync(source: string, ...params: unknown[]): Promise<SQLiteRunResult> {
    return this.runSync(source, ...params);
  }

  async getFirstAsync<T>(source: string, ...params: unknown[]): Promise<T | null> {
    return this.getFirstSync<T>(source, ...params);
  }

  async getAllAsync<T>(source: string, ...params: unknown[]): Promise<T[]> {
    return this.getAllSync<T>(source, ...params);
  }

  async *getEachAsync<T>(source: string, ...params: unknown[]): AsyncIterableIterator<T> {
    yield* this.getAllSync<T>(source, ...params);
  }
}

export function openDatabaseSync(
  databaseName: string,
  options: SQLiteOpenOptions = {},
  directory?: string,
): SQLiteDatabase {
  const databasePath = createDatabasePath(databaseName, directory);
  if (databasePath !== ':memory:') fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  return new SQLiteDatabase(databasePath, options, new DatabaseSync(databasePath));
}

export async function openDatabaseAsync(
  databaseName: string,
  options: SQLiteOpenOptions = {},
  directory?: string,
): Promise<SQLiteDatabase> {
  return openDatabaseSync(databaseName, options, directory);
}

/** Like the native `deleteDatabaseFiles`: fails when the file is missing or can't be deleted, then removes sidecars. */
export function deleteDatabaseSync(databaseName: string, directory?: string): void {
  const databasePath = createDatabasePath(databaseName, directory);
  if (!fs.existsSync(databasePath)) throw new Error(`Database '${databaseName}' not found`);
  fs.rmSync(databasePath);
  for (const suffix of ['-journal', '-wal', '-shm']) fs.rmSync(databasePath + suffix, { force: true });
}

export async function deleteDatabaseAsync(databaseName: string, directory?: string): Promise<void> {
  deleteDatabaseSync(databaseName, directory);
}
