/**
 * The `settings` table (one row): base currency, theme, buffer, name (Kotlin `SettingsDao` + `WriteSettingsDao`).
 * `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import { getLocales } from 'expo-localization';
import { execute, executeMany, queryAll, queryFirst } from '@ivy/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@ivy/core/db/sql';
import { currencyCode } from '@ivy/core/money/currency';
import { Theme } from '@ivy/base/legacy/Theme';

export { Theme };

export const SETTINGS_TABLE = 'settings';

/** Used when neither the settings nor the device region give a currency. */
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

/** The base currency: the settings row's, else the device region's currency, else USD. */
export async function getBaseCurrency(): Promise<string> {
  const row = await queryFirst<{ readonly currency: string | null }>('SELECT * FROM settings LIMIT 1');
  const code = row?.currency ?? getLocales()[0]?.currencyCode ?? null;
  return (code != null ? currencyCode(code) : null) ?? FALLBACK_CURRENCY;
}

// ---------------------------------------------------------------- reads (SettingsDao)

/** The settings row; throws when there is none (Room's non-null return type). */
export async function findFirst(): Promise<Settings> {
  const settings = await findFirstOrNull();
  if (settings == null) {
    throw new Error(
      'The query result was empty, but expected a single row to return a NON-NULL object of type <com.ivy.data.db.entity.SettingsEntity>.',
    );
  }
  return settings;
}

export async function findFirstOrNull(): Promise<Settings | null> {
  const row = await queryFirst<SettingsRow>('SELECT * FROM settings LIMIT 1');
  return row == null ? null : toSettings(row);
}

export async function findAll(): Promise<Settings[]> {
  return (await queryAll<SettingsRow>('SELECT * FROM settings')).map(toSettings);
}

export async function findById(id: string): Promise<Settings | null> {
  const row = await queryFirst<SettingsRow>('SELECT * FROM settings WHERE id = :id', { id });
  return row == null ? null : toSettings(row);
}

// ---------------------------------------------------------------- writes (WriteSettingsDao)

const UPSERT = upsertSql(SETTINGS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Settings): Promise<void> {
  await saveMany([value]);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Settings[]): Promise<void> {
  await executeMany(
    SETTINGS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toSettingsRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string): Promise<void> {
  await execute('DELETE FROM settings WHERE id = :id', { id });
}

export async function deleteAll(): Promise<void> {
  await execute('DELETE FROM settings');
}
