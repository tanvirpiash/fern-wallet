/**
 * String helpers with the Kotlin semantics the app's behaviour depends on (blank checks, number parsing,
 * locale-aware case changes in the app locale).
 */
import { Locale } from '@fern/core/i18n/locale';

/** Kotlin `isBlank()` (null counts as blank: `isNullOrBlank()`). */
export function isBlank(s: string | null | undefined): boolean {
  return s == null || s.trim().length === 0;
}

/** Kotlin `isNotBlank()` / `!isNullOrBlank()` */
export function isNotBlank(s: string | null | undefined): s is string {
  return !isBlank(s);
}

/** Kotlin `String?.isNotNullOrBlank()` */
export const isNotNullOrBlank = isNotBlank;

/** Kotlin `String.toDoubleOrNull()` (rejects "", " ", "1,5", surrounding spaces; accepts "1.", ".5", "1e3", "2d"). */
export function toDoubleOrNull(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = s.trim();
  if (t.length === 0 || t !== s) return null;
  if (!/^[+-]?(NaN|Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)[dDfF]?$/.test(t)) return null;
  return parseFloat(t.replace(/[dDfF]$/, ''));
}

/** Kotlin `String.toIntOrNull()` (32-bit range). */
export function toIntOrNull(s: string | null | undefined): number | null {
  if (s == null || !/^[+-]?\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n > 2147483647 || n < -2147483648 ? null : n;
}

/** Kotlin `lowercase(Locale.getDefault())` */
export function toLowerCaseLocal(s: string): string {
  return s.toLocaleLowerCase(Locale.getDefault().toLanguageTag());
}

/** Kotlin `replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.getDefault()) else it.toString() }` */
export function capitalizeLocal(s: string): string {
  if (s.length === 0) return s;
  const first = s.charAt(0);
  const isLowerCase = first !== first.toUpperCase() && first === first.toLowerCase();
  const replaced = isLowerCase ? first.toLocaleUpperCase(Locale.getDefault().toLanguageTag()) : first;
  return replaced + s.slice(1);
}

/** Kotlin `split(" ").joinToString(" ") { it.capitalizeLocal() }` */
export function capitalizeWords(s: string): string {
  return s
    .split(' ')
    .map((it) => capitalizeLocal(it))
    .join(' ');
}
