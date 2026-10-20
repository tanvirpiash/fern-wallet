/** Currency codes and amounts as the app stores them. */

/** A currency code as stored: trimmed, upper-case; `null` when blank. */
export function currencyCode(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed.toUpperCase();
}

/** A rate / amount that must be > 0 and finite. */
export function isPositiveNumber(value: number): boolean {
  return value > 0 && Number.isFinite(value);
}
