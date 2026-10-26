/**
 * The `exchange_rates` table: one row per (base currency, currency); `manualOverride` rows were set by the user and
 * survive syncing.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { currencyCode, isPositiveNumber } from '@fern/core/money/currency';

export const EXCHANGE_RATES_TABLE = 'exchange_rates';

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

export async function saveRates(rates: readonly ExchangeRate[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    EXCHANGE_RATES_TABLE,
    UPSERT,
    rates.map((r) => [r.baseCurrency, r.currency, r.rate, r.manualOverride ? 1 : 0]),
  );
}

export async function saveRate(rate: ExchangeRate, db: Db = appDb): Promise<void> {
  await saveRates([rate], db);
}

export async function deleteRate(baseCurrency: string, currency: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency', {
    baseCurrency,
    currency,
  });
}

export async function deleteAllRates(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM exchange_rates');
}
