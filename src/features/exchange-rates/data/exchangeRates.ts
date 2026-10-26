/**
 * The `exchange_rates` table: one row per (base currency, currency); `manualOverride` rows were set by the user and
 * survive syncing.
 */
import { getLocales } from 'expo-localization';
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { findAll as findAllAccounts } from '@fern/features/accounts/data/accounts';
import { findFirstOrNull as findSettings } from '@fern/features/settings/data/settings';
import { currencyCode, isPositiveNumber } from '@fern/core/money/currency';

export const EXCHANGE_RATES_TABLE = 'exchange_rates';

/**
 * The rates amounts can be converted with — base currency → a currency an account uses — as a table name for
 * `meta.tables`: screens that convert amounts read this instead of `EXCHANGE_RATES_TABLE`, so the daily sync's
 * hundreds of other currencies don't reload them. Every rate write goes through this module (`test/exchangeRateWrites`
 * checks), which announces it when a written rate is one of these.
 */
export const RATES_IN_USE_TABLE = 'exchange_rates_in_use';

export interface ExchangeRate {
  readonly baseCurrency: string;
  readonly currency: string;
  readonly rate: number;
  readonly manualOverride: boolean;
}

interface ExchangeRateRow {
  readonly baseCurrency: string;
  readonly currency: string;
  readonly rate: number;
  readonly manualOverride: number;
}

/** A row → rate; rows with a blank code or a non-positive rate are skipped (as the Kotlin app did). */
function toRate(row: ExchangeRateRow): ExchangeRate | null {
  const baseCurrency = currencyCode(row.baseCurrency);
  const currency = currencyCode(row.currency);
  if (baseCurrency == null || currency == null || !isPositiveNumber(row.rate)) return null;
  return { baseCurrency, currency, rate: row.rate, manualOverride: row.manualOverride === 1 };
}

function toRates(rows: readonly ExchangeRateRow[]): ExchangeRate[] {
  return rows.map(toRate).filter((it) => it != null);
}

export async function findAllRates(db: Db = appDb): Promise<ExchangeRate[]> {
  return toRates(await db.queryAll<ExchangeRateRow>('SELECT * FROM exchange_rates'));
}

export async function findManualOverrides(db: Db = appDb): Promise<ExchangeRate[]> {
  return toRates(await db.queryAll<ExchangeRateRow>('SELECT * FROM exchange_rates WHERE manualOverride = 1'));
}

const rateKey = (baseCurrency: string, currency: string) => `${baseCurrency}\u0000${currency}`;

/** Every stored rate by its exact codes, kept until the next write to the table (one read instead of one per lookup). */
const storedRates = cachedRead([EXCHANGE_RATES_TABLE], async (db) => {
  const rows = await db.queryAll<Pick<ExchangeRateRow, 'baseCurrency' | 'currency' | 'rate'>>(
    'SELECT baseCurrency, currency, rate FROM exchange_rates',
  );
  return new Map(rows.map((r) => [rateKey(r.baseCurrency, r.currency), r.rate]));
});

/**
 * Kotlin `ExchangeRatesDao.findByBaseCurrencyAndCurrency`: the stored rate of the exact (unnormalized) codes, or null.
 * The rate is returned as stored (no validation).
 */
export async function findRate(baseCurrency: string, currency: string, db: Db = appDb): Promise<number | null> {
  return (await storedRates(db)).get(rateKey(baseCurrency, currency)) ?? null;
}

const UPSERT =
  'INSERT INTO `exchange_rates` (`baseCurrency`,`currency`,`rate`,`manualOverride`) VALUES (?,?,?,?) ' +
  'ON CONFLICT(`baseCurrency`,`currency`) DO UPDATE SET `rate`=excluded.`rate`,`manualOverride`=excluded.`manualOverride`';

/**
 * Whether any of the rates is one amounts are converted with: from the base currency to a currency an account (or the
 * base) uses. Codes are compared as stored and normalized — the conversions use both.
 */
async function inUse(rates: readonly Pick<ExchangeRate, 'baseCurrency' | 'currency'>[], db: Db): Promise<boolean> {
  const both = (code: string | null | undefined) => (code == null ? [] : [code, currencyCode(code) ?? code]);
  const [settings, accounts] = await Promise.all([findSettings(db), findAllAccounts(false, db)]);
  const bases = new Set([...both(settings?.currency), ...both(getLocales()[0]?.currencyCode)]);
  const currencies = new Set([...bases, ...accounts.flatMap((it) => both(it.currency))]);
  return rates.some(
    (r) =>
      both(r.baseCurrency).some((code) => bases.has(code)) && both(r.currency).some((code) => currencies.has(code)),
  );
}

export async function saveRates(rates: readonly ExchangeRate[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    EXCHANGE_RATES_TABLE,
    UPSERT,
    rates.map((r) => [r.baseCurrency, r.currency, r.rate, r.manualOverride ? 1 : 0]),
  );
  if (await inUse(rates, db)) db.touched([RATES_IN_USE_TABLE]);
}

export async function saveRate(rate: ExchangeRate, db: Db = appDb): Promise<void> {
  await saveRates([rate], db);
}

export async function deleteRate(baseCurrency: string, currency: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency', {
    baseCurrency,
    currency,
  });
  if (await inUse([{ baseCurrency, currency }], db)) db.touched([RATES_IN_USE_TABLE]);
}

export async function deleteAllRates(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM exchange_rates');
  db.touched([RATES_IN_USE_TABLE]);
}
