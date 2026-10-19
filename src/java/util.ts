/**
 * `java.util.Locale` / `java.util.Currency` / `java.util.concurrent.TimeUnit` equivalents.
 *
 *   Locale.getDefault()           -> Locale.getDefault()
 *   Locale.US / Locale.ENGLISH    -> Locale.US / Locale.ENGLISH
 *   Currency.getInstance("USD")   -> Currency.getInstance('USD')
 *   TimeUnit.MINUTES.toMillis(30) -> TimeUnit.MINUTES.toMillis(30)
 */
import { getLocales } from 'expo-localization';

export class Locale {
  constructor(
    readonly language: string,
    readonly country: string = '',
  ) {}

  /** BCP-47 tag for Intl APIs */
  toLanguageTag(): string {
    return this.country ? `${this.language}-${this.country}` : this.language;
  }

  toString(): string {
    return this.country ? `${this.language}_${this.country}` : this.language;
  }

  getLanguage(): string {
    return this.language;
  }

  getCountry(): string {
    return this.country;
  }

  equals(other: unknown): boolean {
    return other instanceof Locale && other.language === this.language && other.country === this.country;
  }

  static readonly US = new Locale('en', 'US');
  static readonly UK = new Locale('en', 'GB');
  static readonly ENGLISH = new Locale('en');
  static readonly GERMAN = new Locale('de');
  static readonly ROOT = new Locale('');

  private static defaultLocale: Locale | null = null;

  static getDefault(): Locale {
    if (Locale.defaultLocale) return Locale.defaultLocale;
    try {
      const l = getLocales()[0];
      return new Locale(l?.languageCode ?? 'en', l?.regionCode ?? '');
    } catch {
      return Locale.US;
    }
  }

  static setDefault(locale: Locale): void {
    Locale.defaultLocale = locale;
  }

  static forLanguageTag(tag: string): Locale {
    const [language, country] = tag.split(/[-_]/);
    return new Locale(language ?? '', (country ?? '').toUpperCase());
  }
}

/** ISO-4217 currency data (code -> fraction digits) for the subset Java exposes via `Currency`. */
const CURRENCY_FRACTION_DIGITS: Record<string, number> = {
  BHD: 3,
  BIF: 0,
  CLF: 4,
  CLP: 0,
  DJF: 0,
  GNF: 0,
  IQD: 3,
  ISK: 0,
  JOD: 3,
  JPY: 0,
  KMF: 0,
  KRW: 0,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  PYG: 0,
  RWF: 0,
  TND: 3,
  UGX: 0,
  UYI: 0,
  UYW: 4,
  VND: 0,
  VUV: 0,
  XAF: 0,
  XOF: 0,
  XPF: 0,
};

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

export class Currency {
  private constructor(readonly currencyCode: string) {}

  getCurrencyCode(): string {
    return this.currencyCode;
  }

  get defaultFractionDigits(): number {
    return CURRENCY_FRACTION_DIGITS[this.currencyCode] ?? 2;
  }

  getDisplayName(locale: Locale = Locale.getDefault()): string {
    try {
      const dn = new Intl.DisplayNames([locale.toLanguageTag()], { type: 'currency' });
      return dn.of(this.currencyCode) ?? this.currencyCode;
    } catch {
      return this.currencyCode;
    }
  }

  get displayName(): string {
    return this.getDisplayName();
  }

  getSymbol(locale: Locale = Locale.getDefault()): string {
    try {
      const parts = new Intl.NumberFormat(locale.toLanguageTag(), {
        style: 'currency',
        currency: this.currencyCode,
      }).formatToParts(0);
      return parts.find((p) => p.type === 'currency')?.value ?? this.currencyCode;
    } catch {
      return this.currencyCode;
    }
  }

  get symbol(): string {
    return this.getSymbol();
  }

  /** Throws IllegalArgumentException for unknown codes / returns null for a locale without currency, like Java. */
  static getInstance(codeOrLocale: string | Locale): Currency {
    if (codeOrLocale instanceof Locale) {
      const code = REGION_CURRENCY[codeOrLocale.country];
      if (!code) return null as unknown as Currency;
      return new Currency(code);
    }
    // Java is case-sensitive: Currency.getInstance("usd") throws IllegalArgumentException.
    const code = codeOrLocale;
    if (!/^[A-Z]{3}$/.test(code) || !Currency.isoCodes().has(code)) {
      throw new Error(`IllegalArgumentException: ${codeOrLocale}`);
    }
    return new Currency(code);
  }

  private static isoCache: Set<string> | null = null;

  private static isoCodes(): Set<string> {
    if (!Currency.isoCache) {
      let codes: string[] = [];
      try {
        codes =
          (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('currency') ?? [];
      } catch {
        codes = [];
      }
      Currency.isoCache = new Set([
        ...codes,
        ...Object.values(REGION_CURRENCY),
        ...Object.keys(CURRENCY_FRACTION_DIGITS),
      ]);
    }
    return Currency.isoCache;
  }

  static getAvailableCurrencies(): Set<Currency> {
    return new Set(Array.from(Currency.isoCodes()).map((c) => new Currency(c)));
  }

  equals(other: unknown): boolean {
    return other instanceof Currency && other.currencyCode === this.currencyCode;
  }

  toString(): string {
    return this.currencyCode;
  }
}

/** `java.util.concurrent.TimeUnit` — conversions truncate toward zero like Java (overflow saturation omitted). */
export class TimeUnit {
  private constructor(
    readonly name: string,
    /** the unit's length in nanoseconds */
    private readonly nanos: number,
  ) {}

  static readonly NANOSECONDS = new TimeUnit('NANOSECONDS', 1);
  static readonly MICROSECONDS = new TimeUnit('MICROSECONDS', 1e3);
  static readonly MILLISECONDS = new TimeUnit('MILLISECONDS', 1e6);
  static readonly SECONDS = new TimeUnit('SECONDS', 1e9);
  static readonly MINUTES = new TimeUnit('MINUTES', 60e9);
  static readonly HOURS = new TimeUnit('HOURS', 3600e9);
  static readonly DAYS = new TimeUnit('DAYS', 86400e9);

  static values(): TimeUnit[] {
    return [
      TimeUnit.NANOSECONDS,
      TimeUnit.MICROSECONDS,
      TimeUnit.MILLISECONDS,
      TimeUnit.SECONDS,
      TimeUnit.MINUTES,
      TimeUnit.HOURS,
      TimeUnit.DAYS,
    ];
  }

  /** `unit.convert(sourceDuration, sourceUnit)` */
  convert(sourceDuration: number, sourceUnit: TimeUnit): number {
    return sourceUnit.nanos >= this.nanos
      ? sourceDuration * (sourceUnit.nanos / this.nanos)
      : Math.trunc(sourceDuration / (this.nanos / sourceUnit.nanos));
  }

  toNanos(duration: number): number {
    return TimeUnit.NANOSECONDS.convert(duration, this);
  }

  toMicros(duration: number): number {
    return TimeUnit.MICROSECONDS.convert(duration, this);
  }

  toMillis(duration: number): number {
    return TimeUnit.MILLISECONDS.convert(duration, this);
  }

  toSeconds(duration: number): number {
    return TimeUnit.SECONDS.convert(duration, this);
  }

  toMinutes(duration: number): number {
    return TimeUnit.MINUTES.convert(duration, this);
  }

  toHours(duration: number): number {
    return TimeUnit.HOURS.convert(duration, this);
  }

  toDays(duration: number): number {
    return TimeUnit.DAYS.convert(duration, this);
  }

  toString(): string {
    return this.name;
  }
}
