/**
 * The `settings` table (one row): base currency, theme, buffer, name (Kotlin `SettingsDao` + `WriteSettingsDao`).
 * `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';

export enum Theme {
  LIGHT = 'LIGHT',
  DARK = 'DARK',
  AUTO = 'AUTO',
  AMOLED_DARK = 'AMOLED_DARK',
}

export const SETTINGS_TABLE = 'settings';

/** Used when neither the settings nor the device region give a currency (`logic/currency.ts`). */
export const FALLBACK_CURRENCY = 'USD';

export interface Settings {
  readonly theme: Theme;
  readonly currency: string;
  readonly bufferAmount: number;
  readonly name: string;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface SettingsRow {
  readonly theme: string;
  readonly currency: string;
  readonly bufferAmount: number;
  readonly name: string;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = ['theme', 'currency', 'bufferAmount', 'name', 'isSynced', 'isDeleted', 'id'] as const;

export function toSettings(row: SettingsRow): Settings {
  return {
    theme: row.theme as Theme,
    currency: row.currency,
    bufferAmount: row.bufferAmount,
    name: row.name,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toSettingsRow(value: Settings): SettingsRow {
  return { ...value, isSynced: fromBoolean(value.isSynced), isDeleted: fromBoolean(value.isDeleted) };
}

// ---------------------------------------------------------------- reads (SettingsDao)

/** The settings row; throws when there is none (Room's non-null return type). */
export async function findFirst(db: Db = appDb): Promise<Settings> {
  const settings = await findFirstOrNull(db);
  if (settings == null) {
    throw new Error(
      'The query result was empty, but expected a single row to return a NON-NULL object of type <SettingsEntity>.',
    );
  }
  return settings;
}

/** The settings row, kept until the next write to the table (screens read it many times per load). */
const firstSettings = cachedRead([SETTINGS_TABLE], async (db) => {
  const row = await db.queryFirst<SettingsRow>('SELECT * FROM settings LIMIT 1');
  return row == null ? null : toSettings(row);
});

export function findFirstOrNull(db: Db = appDb): Promise<Settings | null> {
  return firstSettings(db);
}

export async function findAll(db: Db = appDb): Promise<Settings[]> {
  return (await db.queryAll<SettingsRow>('SELECT * FROM settings')).map(toSettings);
}

export async function findById(id: string, db: Db = appDb): Promise<Settings | null> {
  const row = await db.queryFirst<SettingsRow>('SELECT * FROM settings WHERE id = :id', { id });
  return row == null ? null : toSettings(row);
}

// ---------------------------------------------------------------- writes (WriteSettingsDao)

const UPSERT = upsertSql(SETTINGS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Settings, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Settings[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    SETTINGS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toSettingsRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM settings WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM settings');
}
