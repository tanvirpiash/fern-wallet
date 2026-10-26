/**
 * The base currency (Kotlin `CurrencyRepository.getBaseCurrency`): the settings row's currency, else the device
 * region's currency, normalized like `AssetCode` (trimmed, upper-case); USD when neither gives a code.
 *
 * Kept until the next write to `settings` (`cachedRead`): loaders ask for it many times per load. The device currency comes from expo-localization (Android's `Currency` of the device
 * locale) instead of the old `java.util.Currency` emulation's region table.
 */
import { getLocales } from 'expo-localization';
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { currencyCode } from '@fern/core/money/currency';
import { FALLBACK_CURRENCY, SETTINGS_TABLE } from '../data/settings';

const baseCurrency = cachedRead([SETTINGS_TABLE], async (db) => {
  const row = await db.queryFirst<{ readonly currency: string | null }>('SELECT currency FROM settings LIMIT 1');
  const code = row?.currency ?? getLocales()[0]?.currencyCode ?? null;
  return (code != null ? currencyCode(code) : null) ?? FALLBACK_CURRENCY;
});

export function getBaseCurrency(db: Db = appDb): Promise<string> {
  return baseCurrency(db);
}
