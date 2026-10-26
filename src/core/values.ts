/**
 * The value rules the old domain value classes enforced, as plain functions (Kotlin `NotBlankTrimmedString`,
 * `IconAsset`). Currency codes and positive amounts: `@fern/core/money/currency`.
 */

/** Kotlin `NotBlankTrimmedString.from(raw)`: the trimmed text, or null when it is blank. */
export function notBlankTrimmed(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Kotlin `IconAsset.from(raw).getOrNull()`: the trimmed, lower-cased icon name; null when it is blank or contains a
 * space (a null `raw` stays null).
 */
export function iconAsset(raw: string | null | undefined): string | null {
  const trimmed = notBlankTrimmed(raw);
  if (trimmed == null || trimmed.includes(' ')) return null;
  return trimmed.toLowerCase();
}
