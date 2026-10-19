/**
 * `androidx.room.testing.MigrationTestHelper` for the TS Room runtime (tests only).
 *
 *  - `createDatabase(name, version)` creates the database at `version` from Room's exported schema JSON
 *    (`test/resources/room-schemas/<db>/<version>.json`, the same files the Kotlin androidTest reads as assets):
 *    entity `createSql`, `setupQueries` (room_master_table + identity hash) and `PRAGMA user_version`.
 *  - `runMigrationsAndValidate(name, version, validateDroppedTables, ...migrations)` opens it through the production
 *    `RoomDatabase.open` (so the real migration runner of `@ivy/android/room/Room` executes the migrations, plus the
 *    database's auto-migrations) and validates the result against `<version>.json` like Room's `TableInfo`
 *    comparison: columns (name, affinity, notNull, primary-key position, default value), foreign keys, indices,
 *    and, with `validateDroppedTables`, that no unexpected table is left.
 *  - The returned databases expose the `SupportSQLiteDatabase` / `SupportSQLiteStatement` / `Cursor` subset the
 *    Kotlin tests use (`compileStatement`, `bindString/Double/Long/Null`, `executeInsert`, `query`, `moveToFirst`, …).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as Effect from 'effect/Effect';
import { openDatabaseSync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';
import { appContext } from '@ivy/android/content/Context';
import { RoomDatabase, type Migration } from '@ivy/android/room/Room';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';

const SCHEMAS_DIR = path.resolve(import.meta.dirname, '../resources/room-schemas');

// ---------------------------------------------------------------- exported schema JSON

interface FieldBundle {
  readonly fieldPath: string;
  readonly columnName: string;
  readonly affinity: string;
  readonly notNull: boolean;
  readonly defaultValue?: string;
}

interface EntityBundle {
  readonly tableName: string;
  readonly createSql: string;
  readonly fields: readonly FieldBundle[];
  readonly primaryKey: { readonly autoGenerate: boolean; readonly columnNames: readonly string[] };
  readonly indices?: readonly {
    readonly name: string;
    readonly unique: boolean;
    readonly columnNames: readonly string[];
  }[];
  readonly foreignKeys?: readonly unknown[];
}

export interface SchemaBundle {
  readonly formatVersion: number;
  readonly database: {
    readonly version: number;
    readonly identityHash: string;
    readonly entities: readonly EntityBundle[];
    readonly views?: readonly unknown[];
    readonly setupQueries: readonly string[];
  };
}

export function loadSchema(dbName: string, version: number): SchemaBundle {
  const file = path.join(SCHEMAS_DIR, dbName, `${version}.json`);
  if (!fs.existsSync(file)) {
    throw new IllegalStateException(
      `Cannot find the schema file in the assets folder. Make sure to include the exported json schemas in your test assert inputs. Missing file: ${dbName}/${version}.json`,
    );
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')) as SchemaBundle;
}

function createSqlOf(entity: EntityBundle): string {
  return entity.createSql.replace('${TABLE_NAME}', entity.tableName);
}

// ---------------------------------------------------------------- TableInfo (androidx.room.util.TableInfo)

/** `SchemaInfoUtilKt.findAffinity` — SQLite's column affinity rules (https://www.sqlite.org/datatype3.html). */
function findAffinity(type: string | null): string {
  if (type == null) return 'BLOB';
  const upper = type.toUpperCase();
  if (upper.includes('INT')) return 'INTEGER';
  if (upper.includes('CHAR') || upper.includes('CLOB') || upper.includes('TEXT')) return 'TEXT';
  if (upper.includes('BLOB')) return 'BLOB';
  if (upper.includes('REAL') || upper.includes('FLOA') || upper.includes('DOUB')) return 'REAL';
  return 'NUMERIC';
}

interface ColumnInfo {
  readonly name: string;
  readonly affinity: string;
  readonly notNull: boolean;
  readonly primaryKeyPosition: number;
  readonly defaultValue: string | null;
}

interface TableInfo {
  readonly name: string;
  readonly columns: ReadonlyMap<string, ColumnInfo>;
  readonly foreignKeys: readonly string[];
  readonly indices: readonly string[];
}

function expectedTableInfo(entity: EntityBundle): TableInfo {
  const columns = new Map<string, ColumnInfo>();
  for (const f of entity.fields) {
    columns.set(f.columnName, {
      name: f.columnName,
      affinity: f.affinity,
      notNull: f.notNull,
      primaryKeyPosition: entity.primaryKey.columnNames.indexOf(f.columnName) + 1,
      defaultValue: f.defaultValue ?? null,
    });
  }
  return {
    name: entity.tableName,
    columns,
    foreignKeys: (entity.foreignKeys ?? []).map((it) => JSON.stringify(it)),
    indices: (entity.indices ?? []).map((it) => `${it.name}(${it.unique ? 'unique ' : ''}${it.columnNames.join(',')})`),
  };
}

/** `TableInfo.read(database, tableName)` */
function readTableInfo(db: SQLiteDatabase, tableName: string): TableInfo {
  const columns = new Map<string, ColumnInfo>();
  for (const c of db.getAllSync<{ name: string; type: string; notnull: number; pk: number; dflt_value: string | null }>(
    `PRAGMA table_info(\`${tableName}\`)`,
  )) {
    columns.set(c.name, {
      name: c.name,
      affinity: findAffinity(c.type),
      notNull: c.notnull !== 0,
      primaryKeyPosition: c.pk,
      defaultValue: c.dflt_value,
    });
  }
  const foreignKeys = db
    .getAllSync<Record<string, unknown>>(`PRAGMA foreign_key_list(\`${tableName}\`)`)
    .map((it) => JSON.stringify(it));
  // Room only reads indices created with CREATE INDEX (origin 'c'); PK/unique auto-indices are skipped.
  const indices = db
    .getAllSync<{ name: string; unique: number; origin: string }>(`PRAGMA index_list(\`${tableName}\`)`)
    .filter((it) => it.origin === 'c')
    .map((it) => {
      const cols = db
        .getAllSync<{ seqno: number; name: string }>(`PRAGMA index_info(\`${it.name}\`)`)
        .sort((a, b) => a.seqno - b.seqno)
        .map((c) => c.name);
      return `${it.name}(${it.unique ? 'unique ' : ''}${cols.join(',')})`;
    });
  return { name: tableName, columns, foreignKeys, indices };
}

/** `TableInfo.Column.defaultValueEqualsCommon` (ignores surrounding parentheses). */
function defaultValueEquals(current: string, other: string | null): boolean {
  if (current === other) return true;
  const strip = (s: string) => {
    let v = s.trim();
    while (v.startsWith('(') && v.endsWith(')')) v = v.substring(1, v.length - 1).trim();
    return v;
  };
  return other != null && strip(current) === strip(other);
}

/** `TableInfo.Column.equals` for an entity column (expected) vs. a database column (found). */
function columnMatches(expected: ColumnInfo, found: ColumnInfo | undefined): boolean {
  if (found == null) return false;
  if (expected.primaryKeyPosition !== found.primaryKeyPosition) return false;
  if (expected.name !== found.name) return false;
  if (expected.notNull !== found.notNull) return false;
  if (expected.defaultValue != null && !defaultValueEquals(expected.defaultValue, found.defaultValue)) return false;
  return expected.affinity === found.affinity;
}

function tableMatches(expected: TableInfo, found: TableInfo): boolean {
  if (expected.columns.size !== found.columns.size) return false;
  for (const [name, col] of expected.columns) if (!columnMatches(col, found.columns.get(name))) return false;
  if (expected.foreignKeys.join('|') !== found.foreignKeys.join('|')) return false;
  return [...expected.indices].sort().join('|') === [...found.indices].sort().join('|');
}

function describeTable(t: TableInfo): string {
  const cols = [...t.columns.values()]
    .map(
      (c) =>
        `${c.name}(affinity=${c.affinity}, notNull=${c.notNull}, primaryKeyPosition=${c.primaryKeyPosition}, defaultValue='${c.defaultValue ?? 'undefined'}')`,
    )
    .join(', ');
  return `TableInfo{name='${t.name}', columns={${cols}}, foreignKeys=[${t.foreignKeys.join(', ')}], indices=[${t.indices.join(', ')}]}`;
}

/** Room's schema validation (`onValidateSchema` / `MigrationTestHelper.validateMigration`). */
export function validateSchema(db: SQLiteDatabase, schema: SchemaBundle, validateDroppedTables: boolean): void {
  for (const entity of schema.database.entities) {
    const expected = expectedTableInfo(entity);
    const found = readTableInfo(db, entity.tableName);
    if (!tableMatches(expected, found)) {
      throw new IllegalStateException(
        `Migration didn't properly handle: ${entity.tableName}(${entity.tableName}).\n Expected:\n${describeTable(expected)}\n Found:\n${describeTable(found)}`,
      );
    }
  }
  if (validateDroppedTables) {
    const expectedTables = new Set(schema.database.entities.map((it) => it.tableName));
    const tables = db
      .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((it) => it.name)
      .filter((name) => !name.startsWith('sqlite_') && name !== 'android_metadata' && name !== 'room_master_table');
    for (const table of tables) {
      if (!expectedTables.has(table)) {
        throw new IllegalStateException(`Migration didn't properly handle: Unexpected table ${table}`);
      }
    }
  }
  const identity = db.getFirstSync<{ identity_hash: string }>(
    'SELECT identity_hash FROM room_master_table WHERE id = 42',
  );
  if (identity?.identity_hash !== schema.database.identityHash) {
    throw new IllegalStateException(
      `Room cannot verify the data integrity. Expected identity hash: ${schema.database.identityHash}, found: ${identity?.identity_hash}`,
    );
  }
}

// ---------------------------------------------------------------- SupportSQLite* test facades

/** `android.database.Cursor` (subset). */
export class Cursor {
  private position = -1;

  constructor(
    readonly columnNames: readonly string[],
    private readonly rows: readonly (readonly unknown[])[],
  ) {}

  get count(): number {
    return this.rows.length;
  }

  moveToFirst(): boolean {
    this.position = 0;
    return this.rows.length > 0;
  }

  moveToNext(): boolean {
    this.position++;
    return this.position < this.rows.length;
  }

  getColumnIndexOrThrow(columnName: string): number {
    const i = this.columnNames.indexOf(columnName);
    if (i < 0) throw new Error(`IllegalArgumentException: column '${columnName}' does not exist`);
    return i;
  }

  private value(columnIndex: number): unknown {
    const row = this.rows[this.position];
    if (row == null)
      throw new Error(
        `CursorIndexOutOfBoundsException: Index ${this.position} requested, with a size of ${this.rows.length}`,
      );
    return row[columnIndex];
  }

  getString(columnIndex: number): string | null {
    const v = this.value(columnIndex);
    return v == null ? null : String(v);
  }

  getDouble(columnIndex: number): number {
    const v = this.value(columnIndex);
    return v == null ? 0 : Number(v);
  }

  getLong(columnIndex: number): number {
    const v = this.value(columnIndex);
    return v == null ? 0 : Math.trunc(Number(v));
  }

  isNull(columnIndex: number): boolean {
    return this.value(columnIndex) == null;
  }

  close(): void {}
}

/** `SupportSQLiteStatement` (subset): 1-based binds. */
export class SupportSQLiteStatement {
  private readonly args: SQLiteBindValue[] = [];

  constructor(
    private readonly db: SQLiteDatabase,
    private readonly sql: string,
  ) {}

  bindString(index: number, value: string): void {
    this.args[index - 1] = value;
  }

  bindDouble(index: number, value: number): void {
    this.args[index - 1] = value;
  }

  bindLong(index: number, value: number): void {
    this.args[index - 1] = Math.trunc(value);
  }

  bindNull(index: number): void {
    this.args[index - 1] = null;
  }

  /** returns the row id of the inserted row */
  executeInsert(): number {
    return this.db.runSync(
      this.sql,
      Array.from(this.args, (it) => it ?? null),
    ).lastInsertRowId;
  }

  executeUpdateDelete(): number {
    return this.db.runSync(
      this.sql,
      Array.from(this.args, (it) => it ?? null),
    ).changes;
  }
}

/** `SupportSQLiteDatabase` (subset) over an expo-sqlite connection. */
export class SupportSQLiteDatabase {
  constructor(readonly db: SQLiteDatabase) {}

  compileStatement(sql: string): SupportSQLiteStatement {
    return new SupportSQLiteStatement(this.db, sql);
  }

  execSQL(sql: string, bindArgs: SQLiteBindValue[] = []): void {
    if (bindArgs.length > 0) this.db.runSync(sql, bindArgs);
    else this.db.execSync(sql);
  }

  query(sql: string, bindArgs: SQLiteBindValue[] = []): Cursor {
    const stmt = this.db.prepareSync(sql);
    try {
      const columnNames = stmt.getColumnNamesSync();
      const rows = stmt.executeForRawResultSync<Record<string, unknown>>(bindArgs).getAllSync() as unknown[][];
      return new Cursor(columnNames, rows);
    } finally {
      stmt.finalizeSync();
    }
  }

  get version(): number {
    return this.db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  }

  close(): void {
    this.db.closeSync();
  }
}

// ---------------------------------------------------------------- MigrationTestHelper

export class MigrationTestHelper {
  private readonly managedDatabases: SupportSQLiteDatabase[] = [];
  private readonly managedRooms: RoomDatabase[] = [];

  /**
   * @param databaseName the `@Database` class name (folder of the exported schemas)
   * @param autoMigrations the database's auto-migrations (Room adds them from `@Database(autoMigrations = …)` with
   *   the given `AutoMigrationSpec`s)
   */
  constructor(
    private readonly databaseName: string,
    private readonly autoMigrations: readonly Migration[] = [],
    private readonly directory: string = appContext.databasesDir,
  ) {}

  /** Creates the database at `version` from the exported schema (deleting any existing file first, like Room). */
  createDatabase(name: string, version: number): SupportSQLiteDatabase {
    const schema = loadSchema(this.databaseName, version);
    const file = path.join(this.directory, name);
    for (const suffix of ['', '-wal', '-shm', '-journal']) fs.rmSync(file + suffix, { force: true });

    const db = openDatabaseSync(name, {}, this.directory);
    db.withTransactionSync(() => {
      for (const entity of schema.database.entities) db.execSync(createSqlOf(entity));
      for (const sql of schema.database.setupQueries) db.execSync(sql);
      db.execSync(`PRAGMA user_version = ${version}`);
    });
    const support = new SupportSQLiteDatabase(db);
    this.managedDatabases.push(support);
    return support;
  }

  /** Runs the migrations through the production `RoomDatabase.open` and validates the result against `version`. */
  async runMigrationsAndValidate(
    name: string,
    version: number,
    validateDroppedTables: boolean,
    ...migrations: Migration[]
  ): Promise<SupportSQLiteDatabase> {
    const schema = loadSchema(this.databaseName, version);
    const room = await Effect.runPromise(
      RoomDatabase.open({
        name,
        directory: this.directory,
        schema: {
          version,
          identityHash: schema.database.identityHash,
          createSql: schema.database.entities.map(createSqlOf),
        },
        migrations: [...migrations, ...this.autoMigrations],
      }),
    );
    this.managedRooms.push(room);
    validateSchema(room.db, schema, validateDroppedTables);
    const support = new SupportSQLiteDatabase(room.db);
    this.managedDatabases.push(support);
    return support;
  }

  /** Validates an already opened Room database against the exported schema of `version`. */
  validate(room: RoomDatabase, version: number, validateDroppedTables = true): void {
    validateSchema(room.db, loadSchema(this.databaseName, version), validateDroppedTables);
  }

  /** JUnit rule `finished()`: closes every database the helper opened. */
  finished(): void {
    for (const db of this.managedDatabases.splice(0)) {
      try {
        db.close();
      } catch {
        // already closed
      }
    }
    for (const room of this.managedRooms.splice(0)) {
      try {
        room.db.closeSync();
      } catch {
        // already closed
      }
    }
  }
}
