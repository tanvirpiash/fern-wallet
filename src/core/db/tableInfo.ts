/**
 * `androidx.room.util.TableInfo` (+ `SchemaInfoUtil`) for the Room runtime: reads a table's schema from SQLite
 * (`PRAGMA table_info` / `foreign_key_list` / `index_list`) and compares it like Room's generated
 * `onValidateSchema` does after migrations. Shared with the tests' `MigrationTestHelper`.
 *
 *   TableInfo.read(db, "accounts")      -> readTableInfo(db, 'accounts')
 *   expected == found                   -> tableMatches(expected, found)
 *   "$expected" / "$found"              -> describeTable(t)
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { FERN_INDEX_PREFIX } from './fernIndexes';

/** `SchemaInfoUtilKt.findAffinity` — SQLite's column affinity rules (https://www.sqlite.org/datatype3.html). */
export function findAffinity(type: string | null): string {
  if (type == null) return 'BLOB';
  const upper = type.toUpperCase();
  if (upper.includes('INT')) return 'INTEGER';
  if (upper.includes('CHAR') || upper.includes('CLOB') || upper.includes('TEXT')) return 'TEXT';
  if (upper.includes('BLOB')) return 'BLOB';
  if (upper.includes('REAL') || upper.includes('FLOA') || upper.includes('DOUB')) return 'REAL';
  return 'NUMERIC';
}

/** `TableInfo.Column` */
export interface ColumnInfo {
  readonly name: string;
  readonly affinity: string;
  readonly notNull: boolean;
  readonly primaryKeyPosition: number;
  readonly defaultValue: string | null;
}

/** `TableInfo` (foreign keys and indices in a comparable string form) */
export interface TableInfo {
  readonly name: string;
  readonly columns: ReadonlyMap<string, ColumnInfo>;
  readonly foreignKeys: readonly string[];
  readonly indices: readonly string[];
}

/** `TableInfo.read(database, tableName)` */
export function readTableInfo(db: SQLiteDatabase, tableName: string): TableInfo {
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
  // Room only reads indices created with CREATE INDEX (origin 'c'); PK/unique auto-indices are skipped, and so are
  // Fern's own query indices (`FERN_INDEXES`, not part of Room's schema)
  const indices = db
    .getAllSync<{ name: string; unique: number; origin: string }>(`PRAGMA index_list(\`${tableName}\`)`)
    .filter((it) => it.origin === 'c' && !it.name.startsWith(FERN_INDEX_PREFIX))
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

/**
 * `TableInfo.Column.equals` for an expected column (from the entity) vs. a database column (found): the default
 * value is only compared when the expected column declares one (Room: b/136019383).
 */
function columnMatches(expected: ColumnInfo, found: ColumnInfo | undefined): boolean {
  if (found == null) return false;
  if (expected.primaryKeyPosition !== found.primaryKeyPosition) return false;
  if (expected.name !== found.name) return false;
  if (expected.notNull !== found.notNull) return false;
  if (expected.defaultValue != null && !defaultValueEquals(expected.defaultValue, found.defaultValue)) return false;
  return expected.affinity === found.affinity;
}

/** `TableInfo.equals` (expected first) */
export function tableMatches(expected: TableInfo, found: TableInfo): boolean {
  if (expected.columns.size !== found.columns.size) return false;
  for (const [name, col] of expected.columns) if (!columnMatches(col, found.columns.get(name))) return false;
  if (expected.foreignKeys.join('|') !== found.foreignKeys.join('|')) return false;
  return [...expected.indices].sort().join('|') === [...found.indices].sort().join('|');
}

/** `TableInfo.toString()` */
export function describeTable(t: TableInfo): string {
  const cols = [...t.columns.values()]
    .map(
      (c) =>
        `${c.name}(affinity=${c.affinity}, notNull=${c.notNull}, primaryKeyPosition=${c.primaryKeyPosition}, defaultValue='${c.defaultValue ?? 'undefined'}')`,
    )
    .join(', ');
  return `TableInfo{name='${t.name}', columns={${cols}}, foreignKeys=[${t.foreignKeys.join(', ')}], indices=[${t.indices.join(', ')}]}`;
}
