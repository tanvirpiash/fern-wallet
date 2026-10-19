/**
 * androidx.room equivalent on expo-sqlite + Effect.
 *
 *  @Entity(tableName = "accounts") data class AccountEntity(…)
 *  -> export const AccountEntity = entity<AccountEntity>('accounts', ['id'], { …fields })   (also the @Serializable)
 *
 *  @Dao interface AccountDao { @Query("SELECT * FROM accounts WHERE id = :id") suspend fun findById(id: UUID): AccountEntity? }
 *  -> export interface AccountDao { findById(id: UUID): Effect.Effect<AccountEntity | null> }
 *     export class AccountDao_Impl implements AccountDao {             // what Room's KSP would generate
 *       constructor(private readonly db: RoomDatabase) {}
 *       findById(id: UUID) { return this.db.queryOne('SELECT * FROM accounts WHERE id = :id', { id }, AccountEntity); }
 *     }
 *  @Upsert suspend fun save(value: AccountEntity)                       -> this.db.upsert(AccountEntity, value)
 *  @Insert(onConflict = REPLACE) suspend fun insert(values: List<E>)    -> this.db.insertReplace(EEntity, values)
 *  @Query("DELETE …") suspend fun x(…)                                   -> this.db.execute('DELETE …', { … })
 *  fun findAll(): Flow<List<E>>                                         -> this.db.flow(['table'], () => this.db.query(…))
 *  Room `withTransaction { }`                                           -> db.withTransaction(effect)
 *
 * SQL is kept verbatim from the Kotlin `@Query`; `:name` parameters bind from the args object; list args
 * expand like Room (`IN (:ids)`).
 */
import * as Effect from 'effect/Effect';
import * as PubSub from 'effect/PubSub';
import * as Semaphore from 'effect/Semaphore';
import * as Stream from 'effect/Stream';
import { openDatabaseAsync, openDatabaseSync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';
import { Instant, LocalDateTime } from '@ivy/java/time';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';
import {
  epochMilliToLocalDateTime,
  localDateTimeToEpochMilli,
  serializable,
  type FieldSpec,
  type FieldSpecs,
  KSerializerImpl,
} from '@ivy/kotlinx/serialization';
import { describeTable, readTableInfo, tableMatches } from './TableInfo';

// ---------------------------------------------------------------- entities

export class EntityTable<T> extends KSerializerImpl<T> {
  readonly columns: readonly (keyof T & string)[];

  constructor(
    readonly tableName: string,
    readonly primaryKeys: readonly (keyof T & string)[],
    fields: FieldSpecs<T>,
  ) {
    super(fields);
    this.columns = Object.keys(fields) as (keyof T & string)[];
  }

  /** SQLite row -> entity (RoomTypeConverters parse side) */
  fromRow(row: Record<string, unknown>): T {
    const out: Record<string, unknown> = {};
    for (const key of this.columns) {
      const f = this.fields[key] as FieldSpec<unknown>;
      out[key] = columnToValue(f, row[key]);
    }
    return out as T;
  }

  /** entity -> bind values in column order (RoomTypeConverters save side) */
  toRow(value: T): SQLiteBindValue[] {
    return this.columns.map((key) =>
      valueToColumn(this.fields[key] as FieldSpec<unknown>, (value as Record<string, unknown>)[key]),
    );
  }
}

/** `@Entity(tableName, primaryKeys)` + `@Serializable` in one declaration. */
export function entity<T>(
  tableName: string,
  primaryKeys: readonly (keyof T & string)[],
  fields: FieldSpecs<T>,
): EntityTable<T> {
  return new EntityTable<T>(tableName, primaryKeys, fields);
}

export { serializable };

function columnToValue(f: FieldSpec<unknown>, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  switch (f.kind) {
    case 'boolean':
      return v === 1 || v === true || v === '1';
    case 'instant':
      return Instant.ofEpochMilli(Number(v));
    case 'localDateTime':
      return epochMilliToLocalDateTime(Number(v));
    case 'int':
    case 'long':
      return Math.trunc(Number(v));
    case 'double':
    case 'float':
      return Number(v);
    case 'uuid':
    case 'string':
    case 'enum':
      return String(v);
    default:
      return v;
  }
}

function valueToColumn(f: FieldSpec<unknown>, v: unknown): SQLiteBindValue {
  if (v === null || v === undefined) return null;
  switch (f.kind) {
    case 'boolean':
      return v ? 1 : 0;
    case 'instant':
      return (v as Instant).toEpochMilli();
    case 'localDateTime':
      return localDateTimeToEpochMilli(v as LocalDateTime);
    default:
      return v as SQLiteBindValue;
  }
}

/** Converts a DAO argument the way Room's type converters would. */
export function bindArg(v: unknown): SQLiteBindValue {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Instant) return v.toEpochMilli();
  if (v instanceof LocalDateTime) return localDateTimeToEpochMilli(v);
  return v as SQLiteBindValue;
}

/** Room-style named args: `:id` -> args.id, lists expand to `:ids_0, :ids_1…` */
export function bindNamed(
  sql: string,
  args: Record<string, unknown>,
): { sql: string; params: Record<string, SQLiteBindValue> } {
  const params: Record<string, SQLiteBindValue> = {};
  const out = sql.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (m, name: string) => {
    if (!(name in args)) return m;
    const v = args[name];
    if (Array.isArray(v)) {
      if (v.length === 0) return 'NULL';
      return v
        .map((item, i) => {
          params[`:${name}_${i}`] = bindArg(item);
          return `:${name}_${i}`;
        })
        .join(', ');
    }
    params[`:${name}`] = bindArg(v);
    return `:${name}`;
  });
  return { sql: out, params };
}

const WRITE_TABLE_RE =
  /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+[`"]?(\w+)/i;

// ---------------------------------------------------------------- migrations

/** `SupportSQLiteDatabase` subset used by migrations (synchronous, like Room's migration callback). */
export interface SupportSQLiteDatabase {
  execSQL(sql: string, bindArgs?: SQLiteBindValue[]): void;
  query(sql: string, bindArgs?: SQLiteBindValue[]): Record<string, unknown>[];
}

export abstract class Migration {
  constructor(
    readonly startVersion: number,
    readonly endVersion: number,
  ) {}

  abstract migrate(database: SupportSQLiteDatabase): void;
}

// ---------------------------------------------------------------- schema validation

/** `RoomOpenHelper.hasEmptySchema` */
function hasEmptySchema(db: SQLiteDatabase): boolean {
  return (
    (db.getFirstSync<{ n: number }>("SELECT count(*) AS n FROM sqlite_master WHERE name != 'android_metadata'")?.n ??
      0) === 0
  );
}

/**
 * Room's generated `onValidateSchema`: every entity table must match its expected `TableInfo`. Returns Room's
 * `ValidationResult.expectedFoundMsg` for the first mismatch, `null` when the schema is valid.
 *
 * NOTE(port): Room compiles the expected `TableInfo`s from the entities; here they're read from the schema's
 * `createSql` (generated by Room from the same entities) executed on a scratch in-memory database.
 */
function onValidateSchema(db: SQLiteDatabase, schema: RoomSchema): string | null {
  const expectedDb = openDatabaseSync(':memory:');
  try {
    for (const sql of schema.createSql) expectedDb.execSync(sql);
    const tables = expectedDb
      .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((it) => it.name)
      .filter((name) => !name.startsWith('sqlite_'));
    for (const tableName of tables) {
      const expected = readTableInfo(expectedDb, tableName);
      const found = readTableInfo(db, tableName);
      if (!tableMatches(expected, found)) {
        return `${tableName}(${tableName}).\n Expected:\n${describeTable(expected)}\n Found:\n${describeTable(found)}`;
      }
    }
    return null;
  } finally {
    expectedDb.closeSync();
  }
}

// ---------------------------------------------------------------- database

export interface RoomSchema {
  readonly version: number;
  readonly identityHash: string;
  /** `CREATE TABLE IF NOT EXISTS …` statements from Room's exported schema JSON */
  readonly createSql: readonly string[];
}

export class RoomDatabase {
  private readonly invalidations: PubSub.PubSub<ReadonlySet<string>>;
  private readonly writeLock: Semaphore.Semaphore;
  /** >0 while inside `withTransaction` (SQLite has no nested BEGIN) */
  private txDepth = 0;

  private constructor(
    readonly db: SQLiteDatabase,
    readonly name: string,
  ) {
    this.invalidations = Effect.runSync(PubSub.unbounded<ReadonlySet<string>>());
    this.writeLock = Semaphore.makeUnsafe(1);
  }

  /**
   * `Room.databaseBuilder(context, Db::class.java, name).addMigrations(…).build()`
   * Creates the schema on first open, runs migrations otherwise, and keeps `room_master_table` so the
   * database stays readable by the Kotlin app. Like `RoomOpenHelper`, the schema is validated after migrations
   * (and after creating a non-empty, i.e. pre-packaged, database) and an `IllegalStateException` is thrown on a
   * mismatch (the transaction is rolled back, the database keeps its old version).
   */
  static open(options: {
    name: string;
    directory: string;
    schema: RoomSchema;
    migrations: readonly Migration[];
  }): Effect.Effect<RoomDatabase> {
    return Effect.promise(async () => {
      const db = await openDatabaseAsync(options.name, {}, options.directory);
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      const room = new RoomDatabase(db, options.name);
      room.prepareSync(options.schema, options.migrations);
      return room;
    });
  }

  private prepareSync(schema: RoomSchema, migrations: readonly Migration[]): void {
    const db = this.db;
    const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
    const support: SupportSQLiteDatabase = {
      execSQL: (sql, args) => {
        if (args && args.length > 0) db.runSync(sql, args);
        else db.execSync(sql);
      },
      query: (sql, args) => db.getAllSync<Record<string, unknown>>(sql, args ?? []),
    };
    const setup = () => {
      db.execSync('CREATE TABLE IF NOT EXISTS room_master_table (id INTEGER PRIMARY KEY,identity_hash TEXT)');
      db.runSync('INSERT OR REPLACE INTO room_master_table (id,identity_hash) VALUES(42, ?)', [schema.identityHash]);
    };

    if (version === schema.version) {
      setup();
      return;
    }
    db.withTransactionSync(() => {
      if (version === 0) {
        // RoomOpenHelper.onCreate
        const isEmptyDatabase = hasEmptySchema(db);
        for (const sql of schema.createSql) db.execSync(sql);
        if (!isEmptyDatabase) {
          // A 0 version pre-populated database goes through the create path; validate it.
          const result = onValidateSchema(db, schema);
          if (result != null) {
            throw new IllegalStateException(`Pre-packaged database has an invalid schema: ${result}`);
          }
        }
      } else {
        let current = version;
        while (current < schema.version) {
          const step = migrations
            .filter((m) => m.startVersion === current && m.endVersion <= schema.version)
            .sort((a, b) => b.endVersion - a.endVersion)[0];
          if (!step) {
            throw new Error(
              `IllegalStateException: A migration from ${current} to ${schema.version} was required but not found.`,
            );
          }
          step.migrate(support);
          current = step.endVersion;
        }
        // RoomOpenHelper.onUpgrade
        const result = onValidateSchema(db, schema);
        if (result != null) {
          throw new IllegalStateException(`Migration didn't properly handle: ${result}`);
        }
      }
      setup();
      db.execSync(`PRAGMA user_version = ${schema.version}`);
    });
  }

  // ---------------------------------------------- reads

  query<T>(
    sql: string,
    args: Record<string, unknown>,
    mapper: { fromRow(row: Record<string, unknown>): T },
  ): Effect.Effect<T[]> {
    const b = bindNamed(sql, args);
    return Effect.promise(async () => {
      const rows = await this.db.getAllAsync<Record<string, unknown>>(b.sql, b.params);
      return rows.map((r) => mapper.fromRow(r));
    });
  }

  queryOne<T>(
    sql: string,
    args: Record<string, unknown>,
    mapper: { fromRow(row: Record<string, unknown>): T },
  ): Effect.Effect<T | null> {
    const b = bindNamed(sql, args);
    return Effect.promise(async () => {
      const row = await this.db.getFirstAsync<Record<string, unknown>>(b.sql, b.params);
      return row ? mapper.fromRow(row) : null;
    });
  }

  /** Single-column result (e.g. `SELECT MAX(orderNum) …`, `SELECT COUNT(*) …`) */
  queryScalar<T extends string | number | null>(
    sql: string,
    args: Record<string, unknown> = {},
  ): Effect.Effect<T | null> {
    const b = bindNamed(sql, args);
    return Effect.promise(async () => {
      const row = await this.db.getFirstAsync<Record<string, unknown>>(b.sql, b.params);
      if (!row) return null;
      const v = Object.values(row)[0];
      return (v ?? null) as T | null;
    });
  }

  /** Single-column list (e.g. `SELECT id FROM …`) */
  queryColumn<T>(sql: string, args: Record<string, unknown> = {}): Effect.Effect<T[]> {
    const b = bindNamed(sql, args);
    return Effect.promise(async () => {
      const rows = await this.db.getAllAsync<Record<string, unknown>>(b.sql, b.params);
      return rows.map((r) => Object.values(r)[0] as T);
    });
  }

  /** Room `Flow` query: emits now and after every write to one of `tables`. */
  flow<T>(tables: readonly string[], query: () => Effect.Effect<T>): Stream.Stream<T> {
    const watched = new Set(tables.map((t) => t.toLowerCase()));
    const changes = Stream.fromPubSub(this.invalidations).pipe(
      Stream.filter((changed) => [...changed].some((t) => watched.has(t))),
    );
    return Stream.concat(
      Stream.fromEffect(query()),
      Stream.mapEffect(changes, () => query()),
    );
  }

  // ---------------------------------------------- writes

  private notify(tables: Iterable<string>): Effect.Effect<void> {
    const set = new Set(Array.from(tables, (t) => t.toLowerCase()));
    return set.size === 0 ? Effect.void : Effect.asVoid(PubSub.publish(this.invalidations, set));
  }

  execute(sql: string, args: Record<string, unknown> = {}): Effect.Effect<void> {
    const b = bindNamed(sql, args);
    const table = WRITE_TABLE_RE.exec(sql)?.[1];
    return this.writeLock.withPermits(1)(
      Effect.promise(() => this.db.runAsync(b.sql, b.params)).pipe(Effect.andThen(this.notify(table ? [table] : []))),
    );
  }

  /** `@Upsert` — insert, or update the row with the same primary key. */
  upsert<T>(entityTable: EntityTable<T>, values: T | readonly T[]): Effect.Effect<void> {
    const list = (Array.isArray(values) ? values : [values]) as readonly T[];
    if (list.length === 0) return Effect.void;
    const cols = entityTable.columns;
    const nonPk = cols.filter((c) => !entityTable.primaryKeys.includes(c));
    const sql =
      `INSERT INTO \`${entityTable.tableName}\` (${cols.map((c) => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')}) ` +
      `ON CONFLICT(${entityTable.primaryKeys.map((c) => `\`${c}\``).join(',')}) DO UPDATE SET ` +
      (nonPk.length > 0
        ? nonPk.map((c) => `\`${c}\`=excluded.\`${c}\``).join(',')
        : `\`${cols[0]}\`=excluded.\`${cols[0]}\``);
    return this.writeMany(
      entityTable.tableName,
      sql,
      list.map((v) => entityTable.toRow(v)),
    );
  }

  /** `@Insert(onConflict = OnConflictStrategy.REPLACE)` */
  insertReplace<T>(entityTable: EntityTable<T>, values: T | readonly T[]): Effect.Effect<void> {
    const list = (Array.isArray(values) ? values : [values]) as readonly T[];
    if (list.length === 0) return Effect.void;
    const cols = entityTable.columns;
    const sql = `INSERT OR REPLACE INTO \`${entityTable.tableName}\` (${cols.map((c) => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`;
    return this.writeMany(
      entityTable.tableName,
      sql,
      list.map((v) => entityTable.toRow(v)),
    );
  }

  /** `@Delete` by primary key */
  delete<T>(entityTable: EntityTable<T>, values: T | readonly T[]): Effect.Effect<void> {
    const list = (Array.isArray(values) ? values : [values]) as readonly T[];
    if (list.length === 0) return Effect.void;
    const pks = entityTable.primaryKeys;
    const sql = `DELETE FROM \`${entityTable.tableName}\` WHERE ${pks.map((c) => `\`${c}\` = ?`).join(' AND ')}`;
    const rows = list.map((v) => {
      const row = entityTable.toRow(v);
      return pks.map((pk) => row[entityTable.columns.indexOf(pk)]);
    });
    return this.writeMany(entityTable.tableName, sql, rows);
  }

  private writeMany(table: string, sql: string, rows: SQLiteBindValue[][]): Effect.Effect<void> {
    return this.writeLock.withPermits(1)(
      Effect.promise(async () => {
        const stmt = await this.db.prepareAsync(sql);
        try {
          const run = async () => {
            for (const r of rows) await stmt.executeAsync(r);
          };
          if (this.txDepth > 0) await run();
          else await this.db.withTransactionAsync(run);
        } finally {
          await stmt.finalizeAsync();
        }
      }).pipe(Effect.andThen(this.notify([table]))),
    );
  }

  /** Room `withTransaction { }` — serialized with other writes. */
  withTransaction<A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> {
    return Effect.suspend(() => {
      if (this.txDepth > 0) return effect; // already inside a transaction
      return Effect.acquireUseRelease(
        Effect.promise(async () => {
          await this.db.execAsync('BEGIN');
          this.txDepth++;
        }),
        () => effect,
        (_, exit) =>
          Effect.promise(async () => {
            this.txDepth--;
            await this.db.execAsync(exit._tag === 'Success' ? 'COMMIT' : 'ROLLBACK');
          }),
      );
    });
  }

  /** Clears all tables (Room `clearAllTables()`). */
  clearAllTables(tables: readonly string[]): Effect.Effect<void> {
    return this.writeLock.withPermits(1)(
      Effect.promise(async () => {
        const run = async () => {
          for (const t of tables) await this.db.execAsync(`DELETE FROM \`${t}\``);
        };
        if (this.txDepth > 0) await run();
        else await this.db.withTransactionAsync(run);
      }).pipe(Effect.andThen(this.notify(tables))),
    );
  }

  close(): Effect.Effect<void> {
    return Effect.promise(() => this.db.closeAsync());
  }
}
