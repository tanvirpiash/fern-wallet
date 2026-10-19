import * as LocalAuthentication from 'expo-local-authentication';
import type { Context } from '@ivy/android/content/Context';
import { Currency, Locale } from '@ivy/java/util';
import { firstOrNull, joinToString } from '@ivy/kotlin/collections';

export function swap<T>(self: T[], fromIndex: number, toIndex: number): void {
  const from = self[fromIndex];
  const to = self[toIndex];

  self[fromIndex] = to;
  self[toIndex] = from;
}

export function numberBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

/** NOTE(port): `Currency.getInstance(…)` may return null (ICU) or throw; both mean "no currency" here. */
function currencyOrNull(get: () => Currency | null): Currency | null {
  try {
    return get() ?? null;
  } catch {
    return null;
  }
}

/**
 * NOTE(port): `android.icu.util.Currency` -> `Currency` from `@ivy/java/util`. ICU's `getInstance("usd")` and
 * `getInstance("USD")` both resolve; a throwing lookup falls through to the next option like a null would.
 */
export function getDefaultFIATCurrency(): Currency {
  return (
    currencyOrNull(() => Currency.getInstance(Locale.getDefault())) ??
    currencyOrNull(() => Currency.getInstance('USD')) ??
    currencyOrNull(() => Currency.getInstance('usd')) ??
    firstOrNull(Array.from(Currency.getAvailableCurrencies())) ??
    Currency.getInstance('EUR')
  );
}

export function toUpperCaseLocal(self: string): string {
  return self.toLocaleUpperCase(Locale.getDefault().toLanguageTag());
}

export function toLowerCaseLocal(self: string): string {
  return self.toLocaleLowerCase(Locale.getDefault().toLanguageTag());
}

export function uppercaseLocal(self: string): string {
  return self.toLocaleUpperCase(Locale.getDefault().toLanguageTag());
}

export function capitalizeLocal(self: string): string {
  if (self.length === 0) return self;
  const first = self.charAt(0);
  const isLowerCase = first !== first.toUpperCase() && first === first.toLowerCase();
  const replaced = isLowerCase ? first.toLocaleUpperCase(Locale.getDefault().toLanguageTag()) : first;
  return replaced + self.slice(1);
}

export function capitalizeWords(self: string): string {
  return joinToString(self.split(' '), ' ', (it) => capitalizeLocal(it));
}

/**
 * NOTE(port): `KeyguardManager.isDeviceSecure` is synchronous on Android; expo-local-authentication only has
 * `getEnrolledLevelAsync()`. The level is fetched when this module loads and refreshed on every call, so the
 * result reflects the last known state (assumed secure until the first answer arrives).
 */
let isDeviceSecure = true;

function refreshDeviceSecure(): void {
  LocalAuthentication.getEnrolledLevelAsync()
    .then((level) => {
      isDeviceSecure = level !== LocalAuthentication.SecurityLevel.NONE;
    })
    .catch(() => undefined);
}

refreshDeviceSecure();

export function hasLockScreen(_context: Context): boolean {
  refreshDeviceSecure();
  return isDeviceSecure;
}
