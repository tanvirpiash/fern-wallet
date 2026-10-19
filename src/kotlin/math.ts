/** `kotlin.math.*` and numeric extension equivalents. */

/** Kotlin `Double.roundToInt()` / `roundToLong()` — ties round toward positive infinity like `Math.round`. */
export function roundToInt(x: number): number {
  if (Number.isNaN(x)) throw new Error('IllegalArgumentException: Cannot round NaN value.');
  return Math.round(x);
}

export const roundToLong = roundToInt;

/** Kotlin `abs()` / `absoluteValue` */
export const abs = Math.abs;
export function absoluteValue(x: number): number {
  return Math.abs(x);
}

export const sqrt = Math.sqrt;
export const truncate = Math.trunc;
export const acos = Math.acos;
export const ln = Math.log;
export const log10 = Math.log10;

/** Kotlin `log(x, base)` */
export function log(x: number, base: number): number {
  return Math.log(x) / Math.log(base);
}

/** Kotlin `Double.pow(n)` */
export function pow(x: number, n: number): number {
  return Math.pow(x, n);
}

export const PI = Math.PI;

/** Kotlin `Double.toInt()` — truncates toward zero, saturates, NaN -> 0. */
export function toInt(x: number): number {
  if (Number.isNaN(x)) return 0;
  if (x >= 2147483647) return 2147483647;
  if (x <= -2147483648) return -2147483648;
  return Math.trunc(x);
}

/** Kotlin `Double.toLong()` */
export function toLong(x: number): number {
  if (Number.isNaN(x)) return 0;
  return Math.trunc(x);
}

/** Kotlin `Float` is 32-bit; use when float rounding is observable. */
export const toFloat = Math.fround;

/** Kotlin `Double.sign` */
export function sign(x: number): number {
  return Math.sign(x);
}

/** Kotlin `max`/`min` */
export const max = Math.max;
export const min = Math.min;
