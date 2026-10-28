/**
 * The app's locale (language + region), as Android's `Locale.getDefault()` gave it: the device's first locale from
 * expo-localization, unless `Locale.setDefault` pinned one (`englishOnly.ts`: English texts with the device region;
 * tests pin it too). Formatting (`@fern/core/time/dateTimeFormatter`, `@fern/core/money/format`) and the default
 * currency read it.
 */
import { getLocales } from 'expo-localization';

export class Locale {
  constructor(
    readonly language: string,
    readonly country: string = '',
    /** the region's currency (ISO 4217), as the device gives it (Android `Currency.getInstance(locale)`); null: none */
    readonly currency: string | null = null,
  ) {}

  /** BCP-47 tag for the `Intl` APIs ("en-US", "de"). */
  toLanguageTag(): string {
    return this.country ? `${this.language}-${this.country}` : this.language;
  }

  static readonly US = new Locale('en', 'US');
  static readonly ENGLISH = new Locale('en');
  static readonly GERMAN = new Locale('de');

  private static defaultLocale: Locale | null = null;

  static getDefault(): Locale {
    if (Locale.defaultLocale) return Locale.defaultLocale;
    try {
      const l = getLocales()[0];
      return new Locale(l?.languageCode ?? 'en', l?.regionCode ?? '', l?.currencyCode ?? null);
    } catch {
      return Locale.US;
    }
  }

  static setDefault(locale: Locale): void {
    Locale.defaultLocale = locale;
  }
}
