/**
 * Kotlin's `Double.toString()` (`1.0`, `1.5E-4`, `1.0E21`, `NaN`): how the Kotlin app printed doubles where they are
 * persisted as text (backup JSON, kotlinx). Plain JS `String(1)` would print `1`.
 */
export function doubleToString(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (value === Infinity) return 'Infinity';
  if (value === -Infinity) return '-Infinity';
  if (Number.isInteger(value) && Math.abs(value) < 1e7) return value.toFixed(1);
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e7)) {
    const [m = '', e = ''] = value.toExponential().split('e');
    const mant = m.includes('.') ? m : m + '.0';
    return `${mant}E${parseInt(e, 10)}`;
  }
  return String(value);
}
