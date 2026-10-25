/**
 * Amounts in another currency (Kotlin `ExchangeRatesLogic`, the deprecated exchange helper the planned payments,
 * category stats and loan conversions use): plain doubles, the stored rate of (base currency, currency), a missing or
 * non-positive rate counts as 1.
 *
 * Kotlin quirks kept: the codes are compared as stored (the settings row's currency and the accounts' `currency`
 * column are neither trimmed nor upper-cased here, unlike the repository reads), so a differently written code finds
 * no rate and converts 1:1; an account without a currency isn't converted at all.
 */
import { appDb, type Db } from '@ivy/core/db/database';
import { findAll as findAllAccountRows } from '@ivy/features/accounts/data/accounts';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { findRate } from '../data/exchangeRates';

/** base = BGN, currency = EUR => rate = 0.51 (Kotlin `exchangeRate`). */
async function exchangeRate(baseCurrency: string, currency: string, db: Db = appDb): Promise<number> {
  const rate = await findRate(baseCurrency, currency, db);
  if (rate == null) return 1.0;
  if (rate <= 0) return 1.0;
  return rate;
}

/** Kotlin `amountBaseCurrency(amount, amountCurrency, baseCurrency)` */
export async function amountInBaseCurrency(
  amount: number,
  amountCurrency: string,
  baseCurrency: string,
): Promise<number> {
  if (amountCurrency !== baseCurrency) {
    // convert to base currency
    return amount / (await exchangeRate(baseCurrency, amountCurrency));
  }
  // no conversion needed, return amount
  return amount;
}

/** Kotlin `convertAmount(baseCurrency, amount, fromCurrency, toCurrency)` */
export async function convertAmount(
  baseCurrency: string,
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  db: Db = appDb,
): Promise<number> {
  if (fromCurrency === toCurrency) return amount;

  const amountBaseCurrency = amount / (await exchangeRate(baseCurrency, fromCurrency, db));
  return amountBaseCurrency * (await exchangeRate(baseCurrency, toCurrency, db));
}

/** The stored `currency` of every (not deleted) account by id — Kotlin `accountDao.findAll()` as legacy accounts. */
export type AccountCurrencies = ReadonlyMap<string, string | null>;

export async function accountCurrencies(): Promise<AccountCurrencies> {
  return new Map((await findAllAccountRows()).map((it) => [it.id, it.currency]));
}

/**
 * Kotlin `amountBaseCurrency(amount, accountId, baseCurrency, accounts)`: `amount` in the account's currency →
 * base currency (no conversion when the account is unknown or has no currency).
 */
export async function accountAmountInBaseCurrency(
  amount: number,
  accountId: string,
  baseCurrency: string,
  currencies: AccountCurrencies,
): Promise<number> {
  const trnCurrency = currencies.get(accountId) ?? null;
  if (trnCurrency == null) return amount; // no conversion

  return amountInBaseCurrency(amount, trnCurrency, baseCurrency);
}

/** Something with an amount in its account's currency (a transaction, a planned payment rule). */
export interface AccountAmount {
  readonly amount: number;
  readonly accountId: string;
}

/**
 * Kotlin `Iterable<Transaction>.sumInBaseCurrency()` / `Iterable<PlannedPaymentRule>.sumByDoublePlannedInBaseCurrency()`:
 * the sum of the amounts in the base currency (the settings row's currency; throws without a settings row, like
 * Room's `findFirst`).
 */
export async function sumInBaseCurrency(items: Iterable<AccountAmount>): Promise<number> {
  const baseCurrency = (await findSettings()).currency;
  const currencies = await accountCurrencies();

  let sum = 0;
  for (const it of items) {
    sum += await accountAmountInBaseCurrency(it.amount, it.accountId, baseCurrency, currencies);
  }
  return sum;
}
