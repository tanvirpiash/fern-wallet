/**
 * The base currency (Kotlin `CurrencyRepository.getBaseCurrency`): the settings row's currency, else the device
 * region's currency, normalized like `AssetCode` (trimmed, upper-case); USD when neither gives a code.
 *
 * NOTE(port): Kotlin memoized the value set through `setBaseBaseCurrency` (never called by the app); reads always go
 * to the database here. The device currency comes from expo-localization (Android's `Currency` of the device
 * locale) instead of the old `java.util.Currency` emulation's region table.
 */
import { getLocales } from 'expo-localization';
import { appDb, type Db } from '@fern/core/db/database';
import { currencyCode } from '@fern/core/money/currency';
import { FALLBACK_CURRENCY } from '../data/settings';

export async function getBaseCurrency(db: Db = appDb): Promise<string> {
  const row = await db.queryFirst<{ readonly currency: string | null }>('SELECT * FROM settings LIMIT 1');
  const code = row?.currency ?? getLocales()[0]?.currencyCode ?? null;
  return (code != null ? currencyCode(code) : null) ?? FALLBACK_CURRENCY;
}
