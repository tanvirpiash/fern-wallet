/**
 * SQL for Room's generated writes, so the data modules keep Room's exact statements (column order = entity field
 * order):
 * - `@Upsert` → `INSERT … ON CONFLICT(pk) DO UPDATE SET <non-pk>=excluded.<non-pk>`
 * - `@Insert(onConflict = REPLACE)` → `INSERT OR REPLACE …`
 * - `@Delete` → `DELETE … WHERE <pk> = ?`
 */

const quote = (column: string) => `\`${column}\``;

/** `@Upsert`: insert, or update the row with the same primary key. Bind the columns positionally. */
export function upsertSql(table: string, columns: readonly string[], primaryKeys: readonly string[]): string {
  const nonPk = columns.filter((c) => !primaryKeys.includes(c));
  const updates = (nonPk.length > 0 ? nonPk : columns.slice(0, 1)).map((c) => `${quote(c)}=excluded.${quote(c)}`);
  return (
    `INSERT INTO ${quote(table)} (${columns.map(quote).join(',')}) VALUES (${columns.map(() => '?').join(',')}) ` +
    `ON CONFLICT(${primaryKeys.map(quote).join(',')}) DO UPDATE SET ${updates.join(',')}`
  );
}

/** `@Insert(onConflict = OnConflictStrategy.REPLACE)`. Bind the columns positionally. */
export function insertOrReplaceSql(table: string, columns: readonly string[]): string {
  return `INSERT OR REPLACE INTO ${quote(table)} (${columns.map(quote).join(',')}) VALUES (${columns.map(() => '?').join(',')})`;
}

/** `@Delete`: by primary key. Bind the primary key columns positionally. */
export function deleteByPrimaryKeySql(table: string, primaryKeys: readonly string[]): string {
  return `DELETE FROM ${quote(table)} WHERE ${primaryKeys.map((c) => `${quote(c)} = ?`).join(' AND ')}`;
}

/** A 0/1 column → boolean (`fallback` when the value is missing). */
export function toBoolean(value: number | null | undefined, fallback = false): boolean {
  return value == null ? fallback : value === 1;
}

/** A boolean → its 0/1 column value. */
export function fromBoolean(value: boolean): number {
  return value ? 1 : 0;
}
