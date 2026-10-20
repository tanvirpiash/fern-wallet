/**
 * Currency codes and amounts as the app stores them, and the currencies it offers (Kotlin `IvyCurrency`): every ISO
 * 4217 currency the runtime knows (`Intl`, names in the app locale) plus a fixed list of crypto currencies.
 *
 *   currencyInfo('EUR')        // { code: 'EUR', name: 'Euro', isCrypto: false }; null for a blank / unknown code
 *   defaultCurrency()          // the device region's currency (USD when the region has none)
 *   decimalPlaces('BTC')       // 18 (crypto) / 2 (fiat)
 */
import { Locale } from '@ivy/core/i18n/locale';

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

/** The currency of a device region (Android `Currency.getInstance(locale)`); regions not listed have none. */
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

/** Every fiat currency code: the runtime's `Intl` currencies, then the region currencies, then the extra codes. */
function isoCodes(): Set<string> {
  if (isoCache == null) {
    let codes: string[] = [];
    try {
      codes =
        (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('currency') ?? [];
    } catch {
      codes = [];
    }
    isoCache = new Set([...codes, ...Object.values(REGION_CURRENCY), ...EXTRA_ISO_CODES]);
  }
  return isoCache;
}

/** A fiat currency's name in the app locale (the code when the runtime has none). */
function displayName(code: string): string {
  try {
    const names = new Intl.DisplayNames([Locale.getDefault().toLanguageTag()], { type: 'currency' });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

const fiat = (code: string): CurrencyInfo => ({ code, name: displayName(code), isCrypto: false });

/** Every currency the app offers: the fiat ones, then the crypto ones (Kotlin `IvyCurrency.getAvailable()`). */
export function availableCurrencies(): CurrencyInfo[] {
  return Array.from(isoCodes(), fiat).concat(CRYPTO);
}

/**
 * Kotlin `IvyCurrency.fromCode(code)`: a crypto currency, else an ISO currency (exact upper-case code); null for a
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

/** Kotlin `getDefaultFIATCurrency()`: the currency of the device region, else USD. */
export function defaultFiatCurrencyCode(): string {
  return REGION_CURRENCY[Locale.getDefault().country] ?? 'USD';
}

/** Kotlin `IvyCurrency.getDefault()` */
export function defaultCurrency(): CurrencyInfo {
  return fiat(defaultFiatCurrencyCode());
}

/** Kotlin `IvyCurrency.getDecimalPlaces(code)`: 18 for a crypto currency, else 2. */
export function decimalPlaces(code: string): number {
  return currencyInfo(code)?.isCrypto === true ? CRYPTO_DECIMAL : FIAT_DECIMAL;
}
