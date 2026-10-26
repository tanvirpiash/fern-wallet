/**
 * Amounts in another currency (Kotlin `ExchangeRatesLogic`, the deprecated exchange helper the planned payments,
 * category stats and loan conversions use): plain doubles, the stored rate of (base currency, currency).
 *
 * Missing rate (user decision 2026-10-25; Kotlin counted a missing or non-positive rate as 1): no conversion — the
 * helpers return null, and the sums leave the amount out and put its currency into `missing` (`MissingRates`), like
 * `exchangeOrZero`. A zero amount converts to 0 without a rate.
 *
 * Kotlin quirks kept: the codes are compared as stored (the settings row's currency and the accounts' `currency`
 * column are neither trimmed nor upper-cased here, unlike the repository reads), so a differently written code finds
 * no rate; an account without a currency isn't converted at all.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { findAll as findAllAccountRows } from '@fern/features/accounts/data/accounts';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import { noteMissingRate, type MissingRates } from '@fern/core/money/exchange';
import { findRate } from '../data/exchangeRates';

/** base = BGN, currency = EUR => rate = 0.51 (Kotlin `exchangeRate`); null without a positive rate. */
async function exchangeRate(baseCurrency: string, currency: string, db: Db = appDb): Promise<number | null> {
  const rate = await findRate(baseCurrency, currency, db);
  if (rate == null || !(rate > 0)) return currency === baseCurrency ? 1.0 : null;
  return rate;
}

/**
 * Kotlin `amountBaseCurrency(amount, amountCurrency, baseCurrency)`: null when there's no rate (the currency goes into
 * `missing`).
 */
export async function amountInBaseCurrency(
  amount: number,
  amountCurrency: string,
  baseCurrency: string,
  missing?: MissingRates,
): Promise<number | null> {
  // no conversion needed, return amount
  if (amountCurrency === baseCurrency || amount === 0) return amount;
  // convert to base currency
  const rate = await exchangeRate(baseCurrency, amountCurrency);
  if (rate == null) {
    noteMissingRate(missing, amountCurrency);
    return null;
  }
  return amount / rate;
}

/**
 * Kotlin `convertAmount(baseCurrency, amount, fromCurrency, toCurrency)`: null when a rate is missing (that currency
 * goes into `missing`).
 */
export async function convertAmount(
  baseCurrency: string,
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  missing?: MissingRates,
  db: Db = appDb,
): Promise<number | null> {
  if (fromCurrency === toCurrency || amount === 0) return amount;

  const fromRate = await exchangeRate(baseCurrency, fromCurrency, db);
  if (fromRate == null) {
    noteMissingRate(missing, fromCurrency);
    return null;
  }
  const toRate = await exchangeRate(baseCurrency, toCurrency, db);
  if (toRate == null) {
    noteMissingRate(missing, toCurrency);
    return null;
  }
  return (amount / fromRate) * toRate;
}

/** The stored `currency` of every (not deleted) account by id — Kotlin `accountDao.findAll()` as legacy accounts. */
export type AccountCurrencies = ReadonlyMap<string, string | null>;

export async function accountCurrencies(): Promise<AccountCurrencies> {
  return new Map((await findAllAccountRows()).map((it) => [it.id, it.currency]));
}

/**
 * Kotlin `amountBaseCurrency(amount, accountId, baseCurrency, accounts)`: `amount` in the account's currency →
 * base currency (no conversion when the account is unknown or has no currency); null when there's no rate.
 */
export async function accountAmountInBaseCurrency(
  amount: number,
  accountId: string,
  baseCurrency: string,
  currencies: AccountCurrencies,
  missing?: MissingRates,
): Promise<number | null> {
  const trnCurrency = currencies.get(accountId) ?? null;
  if (trnCurrency == null) return amount; // no conversion

  return amountInBaseCurrency(amount, trnCurrency, baseCurrency, missing);
}

/** Something with an amount in its account's currency (a transaction, a planned payment rule). */
export interface AccountAmount {
  readonly amount: number;
  readonly accountId: string;
}

/**
 * Kotlin `Iterable<Transaction>.sumInBaseCurrency()` / `Iterable<PlannedPaymentRule>.sumByDoublePlannedInBaseCurrency()`:
 * the sum of the amounts in the base currency (the settings row's currency; throws without a settings row, like
 * Room's `findFirst`); amounts without a rate are left out (their currency goes into `missing`).
 */
export async function sumInBaseCurrency(items: Iterable<AccountAmount>, missing?: MissingRates): Promise<number> {
  const baseCurrency = (await findSettings()).currency;
  const currencies = await accountCurrencies();

  let sum = 0;
  for (const it of items) {
    sum += (await accountAmountInBaseCurrency(it.amount, it.accountId, baseCurrency, currencies, missing)) ?? 0;
  }
  return sum;
}
