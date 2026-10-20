/**
 * Transitional adapter (iteration 9): the ported DAOs keep calling `RoomDatabase` with Effect, which now delegates to
 * the Expo-native database module `@ivy/core/db/database` (open + migrations + queries + change notifications). Goes
 * away when the DAOs become plain query modules.
 *
 * Entities: `entity<AccountEntity>('accounts', ['id'], { …fields })` — the table definition plus the backup JSON
 * serializer (kotlinx field specs). SQL is kept verbatim; `:name` parameters bind from the args object.
 */
import * as Effect from 'effect/Effect';
import * as Queue from 'effect/Queue';
import * as Stream from 'effect/Stream';
import type { SQLiteBindValue } from 'expo-sqlite';
import {
  clearTables,
  execute,
  executeMany,
  onTablesChanged,
  openAppDatabase,
  queryAll,
  queryColumn,
  queryFirst,
  queryScalar,
} from '@ivy/core/db/database';
import { Instant, LocalDateTime } from '@ivy/java/time';
import {
  epochMilliToLocalDateTime,
  localDateTimeToEpochMilli,
  serializable,
  type FieldSpec,
  type FieldSpecs,
  KSerializerImpl,
} from '@ivy/kotlinx/serialization';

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

function bindArgs(args: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) out[k] = Array.isArray(v) ? v.map(bindArg) : bindArg(v);
  return out;
}

// ---------------------------------------------------------------- database

export class RoomDatabase {
  /** Opens the app database (`openAppDatabase`: creates or migrates it to the current schema). */
  static open(): Effect.Effect<RoomDatabase> {
    return Effect.promise(async () => {
      await openAppDatabase();
      return new RoomDatabase();
    });
  }

  query<T>(
    sql: string,
    args: Record<string, unknown>,
    mapper: { fromRow(row: Record<string, unknown>): T },
  ): Effect.Effect<T[]> {
    return Effect.promise(async () => (await queryAll(sql, bindArgs(args))).map((r) => mapper.fromRow(r)));
  }

  queryOne<T>(
    sql: string,
    args: Record<string, unknown>,
    mapper: { fromRow(row: Record<string, unknown>): T },
  ): Effect.Effect<T | null> {
    return Effect.promise(async () => {
      const row = await queryFirst(sql, bindArgs(args));
      return row ? mapper.fromRow(row) : null;
    });
  }

  queryScalar<T extends string | number | null>(
    sql: string,
    args: Record<string, unknown> = {},
  ): Effect.Effect<T | null> {
    return Effect.promise(() => queryScalar<T>(sql, bindArgs(args)));
  }

  queryColumn<T>(sql: string, args: Record<string, unknown> = {}): Effect.Effect<T[]> {
    return Effect.promise(() => queryColumn<T>(sql, bindArgs(args)));
  }

  /** Emits now and after every write to one of `tables`. */
  flow<T>(tables: readonly string[], query: () => Effect.Effect<T>): Stream.Stream<T> {
    const watched = new Set(tables.map((t) => t.toLowerCase()));
    const changes = Stream.callback<ReadonlySet<string>>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => onTablesChanged((changed) => Queue.offerUnsafe(queue, changed))),
        (unsubscribe) => Effect.sync(unsubscribe),
      ),
    ).pipe(Stream.filter((changed) => [...changed].some((t) => watched.has(t))));
    return Stream.concat(
      Stream.fromEffect(query()),
      Stream.mapEffect(changes, () => query()),
    );
  }

  execute(sql: string, args: Record<string, unknown> = {}): Effect.Effect<void> {
    return Effect.promise(() => execute(sql, bindArgs(args)));
  }

  /** `@Upsert` — insert, or update the row with the same primary key. */
  upsert<T>(entityTable: EntityTable<T>, values: T | readonly T[]): Effect.Effect<void> {
    const list = (Array.isArray(values) ? values : [values]) as readonly T[];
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
    const pks = entityTable.primaryKeys;
    const sql = `DELETE FROM \`${entityTable.tableName}\` WHERE ${pks.map((c) => `\`${c}\` = ?`).join(' AND ')}`;
    const rows = list.map((v) => {
      const row = entityTable.toRow(v);
      return pks.map((pk) => row[entityTable.columns.indexOf(pk)]);
    });
    return this.writeMany(entityTable.tableName, sql, rows);
  }

  private writeMany(table: string, sql: string, rows: SQLiteBindValue[][]): Effect.Effect<void> {
    return Effect.promise(() => executeMany(table, sql, rows));
  }

  /** Clears all tables (Room `clearAllTables()`). */
  clearAllTables(tables: readonly string[]): Effect.Effect<void> {
    return Effect.promise(() => clearTables(tables));
  }
}
