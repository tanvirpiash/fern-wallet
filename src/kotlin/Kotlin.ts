/**
 * Kotlin stdlib equivalents used by the 1:1 port.
 * Kotlin `kotlin.*` top-level functions map to these.
 */

export class IllegalStateException extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'IllegalStateException';
  }
}

export class IllegalArgumentException extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'IllegalArgumentException';
  }
}

export class NotImplementedError extends Error {
  constructor(message = 'An operation is not implemented.') {
    super(message);
    this.name = 'NotImplementedError';
  }
}

/** Kotlin `error(message)` */
export function error(message: unknown): never {
  throw new IllegalStateException(String(message));
}

/** Kotlin `TODO(reason)` */
export function TODO(reason?: string): never {
  throw new NotImplementedError(reason ? `An operation is not implemented: ${reason}` : undefined);
}

/** Kotlin `require(value) { lazyMessage }` */
export function require(value: boolean, lazyMessage: () => unknown = () => 'Failed requirement.'): asserts value {
  if (!value) throw new IllegalArgumentException(String(lazyMessage()));
}

/** Kotlin `check(value) { lazyMessage }` */
export function check(value: boolean, lazyMessage: () => unknown = () => 'Check failed.'): asserts value {
  if (!value) throw new IllegalStateException(String(lazyMessage()));
}

/** Kotlin `requireNotNull(value) { lazyMessage }` */
export function requireNotNull<T>(
  value: T | null | undefined,
  lazyMessage: () => unknown = () => 'Required value was null.',
): T {
  if (value == null) throw new IllegalArgumentException(String(lazyMessage()));
  return value;
}

/** Kotlin `checkNotNull(value) { lazyMessage }` */
export function checkNotNull<T>(
  value: T | null | undefined,
  lazyMessage: () => unknown = () => 'Required value was null.',
): T {
  if (value == null) throw new IllegalStateException(String(lazyMessage()));
  return value;
}

/** Kotlin `!!` */
export function nn<T>(value: T | null | undefined): T {
  if (value == null) throw new TypeError('NullPointerException');
  return value;
}

/** Kotlin `runCatching { }` returning Kotlin `Result` (named KResult to avoid clashing with effect/Result). */
export class KResult<T> {
  private constructor(
    private readonly value: T | undefined,
    private readonly exception: unknown,
    readonly isSuccess: boolean,
  ) {}

  static success<T>(value: T): KResult<T> {
    return new KResult<T>(value, undefined, true);
  }

  static failure<T>(exception: unknown): KResult<T> {
    return new KResult<T>(undefined, exception, false);
  }

  get isFailure(): boolean {
    return !this.isSuccess;
  }

  getOrNull(): T | null {
    return this.isSuccess ? (this.value as T) : null;
  }

  getOrThrow(): T {
    if (!this.isSuccess) throw this.exception;
    return this.value as T;
  }

  getOrDefault(defaultValue: T): T {
    return this.isSuccess ? (this.value as T) : defaultValue;
  }

  getOrElse(onFailure: (e: unknown) => T): T {
    return this.isSuccess ? (this.value as T) : onFailure(this.exception);
  }

  exceptionOrNull(): unknown {
    return this.isSuccess ? null : this.exception;
  }

  onSuccess(action: (value: T) => void): KResult<T> {
    if (this.isSuccess) action(this.value as T);
    return this;
  }

  onFailure(action: (e: unknown) => void): KResult<T> {
    if (!this.isSuccess) action(this.exception);
    return this;
  }

  map<R>(transform: (value: T) => R): KResult<R> {
    return this.isSuccess ? KResult.success(transform(this.value as T)) : KResult.failure(this.exception);
  }

  fold<R>(onSuccess: (value: T) => R, onFailure: (e: unknown) => R): R {
    return this.isSuccess ? onSuccess(this.value as T) : onFailure(this.exception);
  }
}

export function runCatching<T>(block: () => T): KResult<T> {
  try {
    return KResult.success(block());
  } catch (e) {
    return KResult.failure(e);
  }
}

/** Kotlin `Pair` / `Triple` as tuples. `a to b` -> `[a, b]` */
export type Pair<A, B> = readonly [A, B];
export type Triple<A, B, C> = readonly [A, B, C];

/** Kotlin `Unit` */
export type Unit = void;
export const Unit: void = undefined;

/** Kotlin `Throwable.message` / `localizedMessage` helper for `catch (e: Exception)`. */
export function messageOf(e: unknown): string | null {
  if (e instanceof Error) return e.message;
  return e == null ? null : String(e);
}

/** Kotlin `Double.toString()` (e.g. `1.0`, `1.5E-4`, `NaN`) — matters where doubles are persisted as strings. */
export function doubleToString(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (value === Infinity) return 'Infinity';
  if (value === -Infinity) return '-Infinity';
  if (Number.isInteger(value) && Math.abs(value) < 1e7) return value.toFixed(1);
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e7)) {
    const [m, e] = value.toExponential().split('e');
    const mant = m.includes('.') ? m : m + '.0';
    return `${mant}E${parseInt(e, 10)}`;
  }
  return String(value);
}

/** Kotlin `String.toDoubleOrNull()` (Kotlin rejects "", " ", "1,5"; accepts "1.", ".5", "1e3"). */
export function toDoubleOrNull(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = s.trim();
  if (t.length === 0 || t !== s) return null;
  if (!/^[+-]?(NaN|Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)[dDfF]?$/.test(t)) return null;
  return parseFloat(t.replace(/[dDfF]$/, ''));
}

/** Kotlin `String.toIntOrNull()` */
export function toIntOrNull(s: string | null | undefined): number | null {
  if (s == null || !/^[+-]?\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n > 2147483647 || n < -2147483648 ? null : n;
}

/** Kotlin `String.toLongOrNull()` */
export function toLongOrNull(s: string | null | undefined): number | null {
  if (s == null || !/^[+-]?\d+$/.test(s)) return null;
  return parseInt(s, 10);
}

/** Kotlin `String.isBlank()` / `isNotBlank()` / `isNullOrBlank()` */
export function isBlank(s: string | null | undefined): boolean {
  return s == null || s.trim().length === 0;
}

export function isNotBlank(s: string | null | undefined): s is string {
  return !isBlank(s);
}

export function isNullOrEmpty(s: string | null | undefined): boolean {
  return s == null || s.length === 0;
}

/** Kotlin `String.capitalize()` / `replaceFirstChar { it.uppercase() }` */
export function capitalize(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

/** Kotlin `String.takeIf { it.isNotBlank() }` and friends: `takeIf(x, pred)` */
export function takeIf<T>(value: T, predicate: (it: T) => boolean): T | null {
  return predicate(value) ? value : null;
}

export function takeUnless<T>(value: T, predicate: (it: T) => boolean): T | null {
  return predicate(value) ? null : value;
}

/** Kotlin `repeat(times) { }` */
export function repeat(times: number, action: (index: number) => void): void {
  for (let i = 0; i < times; i++) action(i);
}

/** Kotlin `Int.coerceIn` / `coerceAtLeast` / `coerceAtMost` */
export function coerceIn(value: number, min: number, max: number): number {
  if (min > max)
    throw new IllegalArgumentException(
      `Cannot coerce value to an empty range: maximum ${max} is less than minimum ${min}.`,
    );
  return value < min ? min : value > max ? max : value;
}

export function coerceAtLeast(value: number, min: number): number {
  return value < min ? min : value;
}

export function coerceAtMost(value: number, max: number): number {
  return value > max ? max : value;
}

/** Kotlin integer division `a / b` on Ints (truncates toward zero). */
export function idiv(a: number, b: number): number {
  if (b === 0) throw new Error('ArithmeticException: / by zero');
  return Math.trunc(a / b);
}

/** Kotlin `Int` overflow semantics where it matters (e.g. hashing, ARGB colors). */
export function toInt32(n: number): number {
  return n | 0;
}

/** Kotlin `lazy { }` */
export function lazy<T>(initializer: () => T): { readonly value: T } {
  let initialized = false;
  let value: T;
  return {
    get value(): T {
      if (!initialized) {
        value = initializer();
        initialized = true;
      }
      return value;
    },
  };
}
