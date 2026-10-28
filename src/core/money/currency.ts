/**
 * Currency codes and amounts as the app stores them, and the currencies it offers (the Kotlin currency list): every ISO
 * 4217 currency the runtime knows (`Intl`, names in the app locale) plus a fixed list of crypto currencies.
 *
 *   currencyInfo('EUR')        // { code: 'EUR', name: 'Euro', isCrypto: false }; null for a blank / unknown code
 *   defaultCurrency()          // the device region's currency (USD when the region has none)
 *   decimalPlaces('JPY')       // 0 — the currency's minor-unit decimals (ISO 4217; KWD 3, most 2; crypto 18)
 */
import { Locale } from '@fern/core/i18n/locale';

/** A currency code as stored: trimmed, upper-case; `null` when blank. */
export function currencyCode(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed.toUpperCase();
}

/** A rate / amount that must be > 0 and finite. */
export function isPositiveNumber(value: number): boolean {
  return value > 0 && Number.isFinite(value);
}

// ---------------------------------------------------------------- currencies

export interface CurrencyInfo {
  readonly code: string;
  readonly name: string;
  readonly isCrypto: boolean;
}

const crypto = (code: string, name: string): CurrencyInfo => ({ code, name, isCrypto: true });

const CRYPTO: readonly CurrencyInfo[] = [
  crypto('BTC', 'Bitcoin'),
  crypto('ETH', 'Ethereum'),
  crypto('USDT', 'Tether USD'),
  crypto('BNB', 'Binance Coin'),
  crypto('ADA', 'Cardano'),
  crypto('XRP', 'Ripple'),
  crypto('DOGE', 'Dogecoin'),
  crypto('USDC', 'USD Coin'),
  crypto('DOT', 'Polkadot'),
  crypto('UNI', 'Uniswap'),
  crypto('BUSD', 'Binance USD'),
  crypto('BCH', 'Bitcoin Cash'),
  crypto('SOL', 'Solana'),
  crypto('LTC', 'Litecoin'),
  crypto('LINK', 'ChainLink Token'),
  crypto('SHIB', 'Shiba Inu coin'),
  crypto('LUNA', 'Terra'),
  crypto('AVAX', 'Avalanche'),
  crypto('MATIC', 'Polygon'),
  crypto('CRO', 'Cronos'),
  crypto('WBTC', 'Wrapped Bitcoin'),
  crypto('ALGO', 'Algorand'),
  crypto('XLM', 'Stellar'),
  crypto('MANA', 'Decentraland'),
  crypto('AXS', 'Axie Infinity'),
  crypto('DAI', 'Dai'),
  crypto('ICP', 'Internet Computer'),
  crypto('ATOM', 'Cosmos'),
  crypto('FIL', 'Filecoin'),
  crypto('ETC', 'Ethereum Classic'),
  crypto('DASH', 'Dash'),
  crypto('TRX', 'Tron'),
  crypto('TON', 'Tonchain'),
];

const CRYPTO_DECIMAL = 18;
const FIAT_DECIMAL = 2;

/**
 * ISO 4217 minor units of the currencies that don't have 2 (user decision 2026-10-25: each currency shows and accepts
 * its own decimals; Kotlin used 2 for every fiat currency). Codes not listed (and unknown ones) have 2.
 */
const ISO_DECIMALS: Readonly<Record<string, number>> = {
  BIF: 0,
  CLP: 0,
  DJF: 0,
  GNF: 0,
  ISK: 0,
  JPY: 0,
  KMF: 0,
  KRW: 0,
  PYG: 0,
  RWF: 0,
  UGX: 0,
  UYI: 0,
  VND: 0,
  VUV: 0,
  XAF: 0,
  XOF: 0,
  XPF: 0,
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3,
  CLF: 4,
  UYW: 4,
};

/**
 * The currencies of common regions: the default currency when the device gives none, and part of the currency list
 * (the runtime's `Intl` may not list every currency).
 */
const REGION_CURRENCY: Record<string, string> = {
  US: 'USD',
  GB: 'GBP',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  PT: 'EUR',
  IE: 'EUR',
  FI: 'EUR',
  GR: 'EUR',
  SK: 'EUR',
  SI: 'EUR',
  EE: 'EUR',
  LV: 'EUR',
  LT: 'EUR',
  LU: 'EUR',
  MT: 'EUR',
  CY: 'EUR',
  HR: 'EUR',
  BG: 'BGN',
  RU: 'RUB',
  IN: 'INR',
  ID: 'IDR',
  BR: 'BRL',
  CN: 'CNY',
  TW: 'TWD',
  JP: 'JPY',
  KR: 'KRW',
  VN: 'VND',
  MN: 'MNT',
  PL: 'PLN',
  CZ: 'CZK',
  HU: 'HUF',
  RO: 'RON',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  CH: 'CHF',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  MX: 'MXN',
  AR: 'ARS',
  CL: 'CLP',
  CO: 'COP',
  PE: 'PEN',
  ZA: 'ZAR',
  NG: 'NGN',
  EG: 'EGP',
  SA: 'SAR',
  AE: 'AED',
  TR: 'TRY',
  UA: 'UAH',
  IL: 'ILS',
  TH: 'THB',
  MY: 'MYR',
  SG: 'SGD',
  PH: 'PHP',
  PK: 'PKR',
  BD: 'BDT',
  LK: 'LKR',
  NP: 'NPR',
  KE: 'KES',
  GH: 'GHS',
  MA: 'MAD',
  DZ: 'DZD',
  TN: 'TND',
  HK: 'HKD',
  IR: 'IRR',
  IQ: 'IQD',
  KW: 'KWD',
  QA: 'QAR',
  OM: 'OMR',
  BH: 'BHD',
  JO: 'JOD',
};

/** ISO codes Java knows that the runtime's `Intl` list may lack (non-2-digit currencies and funds). */
const EXTRA_ISO_CODES = [
  'BHD',
  'BIF',
  'CLF',
  'CLP',
  'DJF',
  'GNF',
  'IQD',
  'ISK',
  'JOD',
  'JPY',
  'KMF',
  'KRW',
  'KWD',
  'LYD',
  'OMR',
  'PYG',
  'RWF',
  'TND',
  'UGX',
  'UYI',
  'UYW',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
];

let isoCache: Set<string> | null = null;

/**
 * Every fiat currency code: the runtime's `Intl` currencies, then the region currencies, the extra codes and the
 * device region's currency (so the suggested one is always known).
 */
function isoCodes(): Set<string> {
  if (isoCache == null) {
    let codes: string[] = [];
    try {
      codes =
        (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('currency') ?? [];
    } catch {
      codes = [];
    }
    const device = deviceCurrencyCode();
    isoCache = new Set([
      ...codes,
      ...Object.values(REGION_CURRENCY),
      ...EXTRA_ISO_CODES,
      ...(device != null ? [device] : []),
    ]);
  }
  return isoCache;
}

/** `Intl.DisplayNames` per language tag (the currency picker names ~180 currencies at once). */
const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

/** A fiat currency's name in the app locale (the code when the runtime has none). */
function displayName(code: string): string {
  const tag = Locale.getDefault().toLanguageTag();
  let names = displayNamesCache.get(tag);
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames([tag], { type: 'currency' });
    } catch {
      names = null;
    }
    displayNamesCache.set(tag, names);
  }
  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
}

const fiat = (code: string): CurrencyInfo => ({ code, name: displayName(code), isCrypto: false });

/** Every currency the app offers: the fiat ones, then the crypto ones (Kotlin `getAvailable()`). */
export function availableCurrencies(): CurrencyInfo[] {
  return Array.from(isoCodes(), fiat).concat(CRYPTO);
}

/**
 * Kotlin `fromCode(code)`: a crypto currency, else an ISO currency (exact upper-case code); null for a
 * blank code, or an unknown one (logged, like Kotlin's `printStackTrace()`).
 */
export function currencyInfo(code: string): CurrencyInfo | null {
  if (code.trim().length === 0) return null;
  const cryptoCurrency = CRYPTO.find((it) => it.code === code);
  if (cryptoCurrency != null) return cryptoCurrency;
  if (!/^[A-Z]{3}$/.test(code) || !isoCodes().has(code)) {
    console.error(new Error(`IllegalArgumentException: ${code}`));
    return null;
  }
  return fiat(code);
}

/** The device region's currency code (expo-localization), when it is a valid ISO code. */
function deviceCurrencyCode(): string | null {
  const code = currencyCode(Locale.getDefault().currency ?? '');
  return code != null && /^[A-Z]{3}$/.test(code) ? code : null;
}

/**
 * Kotlin `getDefaultFIATCurrency()`: the currency of the device region (Android `Currency.getInstance(locale)`, through
 * expo-localization), else the region table's, else USD. NOTE: a region missing from the table used to get USD.
 */
export function defaultFiatCurrencyCode(): string {
  return deviceCurrencyCode() ?? REGION_CURRENCY[Locale.getDefault().country] ?? 'USD';
}

/** Kotlin `getDefault()` */
export function defaultCurrency(): CurrencyInfo {
  return fiat(defaultFiatCurrencyCode());
}

/** Whether `code` (normalized: " btc " = BTC) is one of the app's crypto currencies. */
export function isCryptoCurrency(code: string): boolean {
  const normalized = currencyCode(code) ?? '';
  return CRYPTO.some((it) => it.code === normalized);
}

/**
 * The currency's decimals (Kotlin `getDecimalPlaces(code)`: 18 for a crypto currency, else 2): crypto 18,
 * an ISO currency its minor units (JPY 0, EUR 2, KWD 3), anything else 2. The code is normalized first (" jpy " =
 * JPY: legacy rows may hold such codes).
 */
export function decimalPlaces(code: string): number {
  if (isCryptoCurrency(code)) return CRYPTO_DECIMAL;
  return ISO_DECIMALS[currencyCode(code) ?? ''] ?? FIAT_DECIMAL;
}
