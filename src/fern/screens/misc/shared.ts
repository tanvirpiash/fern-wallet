/**
 * Area-local helpers for the "misc" Fresh UI screens (search, features, attributions).
 */

/** Text after the scheme, without a trailing slash: `https://fonts.google.com/icons` -> `fonts.google.com/icons`. */
export function displayUrl(url: string): string {
  return url.replace(/^[a-z]+:\/\//i, '').replace(/\/$/, '');
}
