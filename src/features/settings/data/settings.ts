/**
 * The `settings` table (one row): base currency, theme, buffer, name.
 */
import { getLocales } from 'expo-localization';
import { queryFirst } from '@ivy/core/db/database';
import { currencyCode } from '@ivy/core/money/currency';

export const SETTINGS_TABLE = 'settings';

/** Used when neither the settings nor the device region give a currency. */
export const FALLBACK_CURRENCY = 'USD';

interface SettingsRow {
  readonly currency: string | null;
}

/** The base currency: the settings row's, else the device region's currency, else USD. */
export async function getBaseCurrency(): Promise<string> {
  const row = await queryFirst<SettingsRow>('SELECT * FROM settings LIMIT 1');
  const code = row?.currency ?? getLocales()[0]?.currencyCode ?? null;
  return (code != null ? currencyCode(code) : null) ?? FALLBACK_CURRENCY;
}
