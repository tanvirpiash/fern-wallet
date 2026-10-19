/**
 * `java.math.BigDecimal` with Java *scale* semantics (backed by decimal.js), plus Kotlin operator rules.
 *
 * Kotlin operators on BigDecimal:
 *   a + b  -> a.plus(b)      (scale = max)
 *   a - b  -> a.minus(b)     (scale = max)
 *   a * b  -> a.times(b)     (scale = sum)
 *   a / b  -> a.div(b)       (= divide(b, RoundingMode.HALF_EVEN): result keeps a's scale!)
 *   -a     -> a.unaryMinus()
 *   x.toBigDecimal()  (Double) -> toBigDecimal(x)   (= BigDecimal(x.toString()), e.g. 100.0 -> scale 1)
 *   a.compareTo(b) / a > b  -> a.compareTo(b) > 0
 */
import { Decimal } from 'decimal.js';
import { doubleToString } from '@ivy/kotlin/Kotlin';
import { RoundingMode, toDecimalRounding } from './text';

export { RoundingMode } from './text';

const D = Decimal.clone({ precision: 1000, toExpNeg: -1e9, toExpPos: 1e9 });

/** Exact decimal expansion of an IEEE-754 double (what Java's `new BigDecimal(double)` uses). */
export function exactDoubleToDecimalString(x: number): string {
  if (!Number.isFinite(x)) throw new Error('NumberFormatException: Infinite or NaN');
  if (x === 0) return '0';
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0);
  const negative = bits >> 63n === 1n;
  const expBits = Number((bits >> 52n) & 0x7ffn);
  let mantissa = bits & ((1n << 52n) - 1n);
  let exp: number;
  if (expBits === 0) exp = -1074;
  else {
    mantissa |= 1n << 52n;
    exp = expBits - 1075;
  }
  let out: string;
  if (exp >= 0) {
    out = (mantissa << BigInt(exp)).toString();
  } else {
    const n = -exp;
    let digits = (mantissa * 5n ** BigInt(n)).toString();
    if (digits.length <= n) digits = digits.padStart(n + 1, '0');
    const intPart = digits.slice(0, digits.length - n);
    const frac = digits.slice(digits.length - n).replace(/0+$/, '');
    out = frac.length > 0 ? `${intPart}.${frac}` : intPart;
  }
  return negative ? `-${out}` : out;
}

function scaleOf(text: string): number {
  // BigDecimal("1.50") -> 2 ; BigDecimal("1E+3") -> -3 ; BigDecimal("1.0E10") -> -9
  const m = /^[+-]?(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text.trim());
  if (!m) throw new Error(`NumberFormatException: Character array is missing "exponent" mark 'e' or 'E'. (${text})`);
  const frac = m[2]?.length ?? 0;
  const exp = m[3] ? parseInt(m[3], 10) : 0;
  return frac - exp;
}

export class BigDecimal {
  /** @internal exact value */
  readonly value: Decimal;
  readonly scale: number;

  constructor(value: string | number | Decimal, scale?: number) {
    if (Decimal.isDecimal(value)) {
      this.value = new D(value);
      this.scale = scale ?? Math.max(0, (value as Decimal).decimalPlaces());
    } else if (typeof value === 'number') {
      // Java `BigDecimal(double)`: the *exact* binary value (e.g. 2.675 -> 2.67499999999999982236431605997495353221893310546875).
      // Use `toBigDecimal(x)` / `BigDecimal.valueOf(x)` for the `Double.toString` based forms.
      const s = exactDoubleToDecimalString(value);
      this.value = new D(s);
      this.scale = scale ?? scaleOf(s);
    } else {
      this.value = new D(value.trim());
      this.scale = scale ?? scaleOf(value);
    }
  }

  static readonly ZERO = new BigDecimal('0');
  static readonly ONE = new BigDecimal('1');
  static readonly TEN = new BigDecimal('10');

  static valueOf(x: number, scale?: number): BigDecimal {
    if (scale !== undefined) return new BigDecimal(new D(x).dividedBy(new D(10).pow(scale)), scale);
    return Number.isInteger(x) &&
      Math.abs(x) <= Number.MAX_SAFE_INTEGER &&
      Object.is(x, Math.trunc(x)) &&
      !String(x).includes('.')
      ? new BigDecimal(String(x), 0)
      : new BigDecimal(doubleToString(x));
  }

  private static of(value: Decimal, scale: number): BigDecimal {
    return new BigDecimal(value, scale);
  }

  add(other: BigDecimal): BigDecimal {
    return BigDecimal.of(this.value.plus(other.value), Math.max(this.scale, other.scale));
  }

  subtract(other: BigDecimal): BigDecimal {
    return BigDecimal.of(this.value.minus(other.value), Math.max(this.scale, other.scale));
  }

  multiply(other: BigDecimal): BigDecimal {
    return BigDecimal.of(this.value.times(other.value), this.scale + other.scale);
  }

  /** `divide(divisor, roundingMode)` -> scale of this; `divide(divisor, scale, roundingMode)` */
  divide(other: BigDecimal, scaleOrMode?: number | RoundingMode, mode?: RoundingMode): BigDecimal {
    if (other.value.isZero()) throw new Error('ArithmeticException: / by zero');
    if (scaleOrMode === undefined) {
      const q = this.value.dividedBy(other.value);
      // exact quotient required in Java; preferred scale = this.scale - other.scale
      if (!q.isFinite()) throw new Error('ArithmeticException: Non-terminating decimal expansion');
      return BigDecimal.of(q, Math.max(this.scale - other.scale, q.decimalPlaces()));
    }
    const scale = typeof scaleOrMode === 'number' ? scaleOrMode : this.scale;
    const rm = typeof scaleOrMode === 'number' ? (mode ?? RoundingMode.HALF_EVEN) : scaleOrMode;
    const q = this.value.dividedBy(other.value).toDecimalPlaces(Math.max(0, scale), toDecimalRounding(rm));
    return BigDecimal.of(scale < 0 ? roundNegativeScale(this.value.dividedBy(other.value), scale, rm) : q, scale);
  }

  setScale(newScale: number, mode: RoundingMode = RoundingMode.UNNECESSARY): BigDecimal {
    const v =
      newScale >= 0
        ? this.value.toDecimalPlaces(newScale, toDecimalRounding(mode))
        : roundNegativeScale(this.value, newScale, mode);
    return BigDecimal.of(v, newScale);
  }

  negate(): BigDecimal {
    return BigDecimal.of(this.value.negated(), this.scale);
  }

  abs(): BigDecimal {
    return BigDecimal.of(this.value.abs(), this.scale);
  }

  signum(): number {
    return this.value.isZero() ? 0 : this.value.isNegative() ? -1 : 1;
  }

  compareTo(other: BigDecimal): number {
    return this.value.comparedTo(other.value);
  }

  max(other: BigDecimal): BigDecimal {
    return this.compareTo(other) >= 0 ? this : other;
  }

  min(other: BigDecimal): BigDecimal {
    return this.compareTo(other) <= 0 ? this : other;
  }

  /** Java `equals` compares value AND scale (2.0 != 2.00). */
  equals(other: unknown): boolean {
    return other instanceof BigDecimal && other.scale === this.scale && other.value.equals(this.value);
  }

  stripTrailingZeros(): BigDecimal {
    if (this.value.isZero()) return BigDecimal.ZERO;
    return BigDecimal.of(this.value, this.value.decimalPlaces());
  }

  toDouble(): number {
    return this.value.toNumber();
  }

  toInt(): number {
    return Math.trunc(this.value.toNumber()) | 0;
  }

  toLong(): number {
    return Math.trunc(this.value.toNumber());
  }

  toPlainString(): string {
    return this.scale > 0 ? this.value.toFixed(this.scale) : this.value.toFixed(0);
  }

  toString(): string {
    return this.toPlainString();
  }

  precision(): number {
    return this.value.isZero() ? 1 : this.value.precision(true);
  }

  // ------------------------------------------------ Kotlin operators
  plus(other: BigDecimal): BigDecimal {
    return this.add(other);
  }

  minus(other: BigDecimal): BigDecimal {
    return this.subtract(other);
  }

  times(other: BigDecimal): BigDecimal {
    return this.multiply(other);
  }

  /** Kotlin `operator fun BigDecimal.div(other) = this.divide(other, RoundingMode.HALF_EVEN)` */
  div(other: BigDecimal): BigDecimal {
    return this.divide(other, RoundingMode.HALF_EVEN);
  }

  /** Kotlin `operator fun BigDecimal.rem(other) = this.remainder(other)` */
  rem(other: BigDecimal): BigDecimal {
    return BigDecimal.of(this.value.mod(other.value), Math.max(this.scale, other.scale));
  }

  unaryMinus(): BigDecimal {
    return this.negate();
  }
}

function roundNegativeScale(v: Decimal, scale: number, mode: RoundingMode): Decimal {
  const f = new D(10).pow(-scale);
  return v.dividedBy(f).toDecimalPlaces(0, toDecimalRounding(mode)).times(f);
}

/** Kotlin `Double.toBigDecimal()` = `BigDecimal(this.toString())` */
export function toBigDecimal(x: number | string): BigDecimal {
  return typeof x === 'string' ? new BigDecimal(x) : new BigDecimal(doubleToString(x));
}

/** Kotlin `Int.toBigDecimal()` / `Long.toBigDecimal()` */
export function intToBigDecimal(x: number): BigDecimal {
  return new BigDecimal(String(Math.trunc(x)), 0);
}

/** Kotlin `Iterable<BigDecimal>.sumOf { }` */
export function sumOfBigDecimal<T>(items: Iterable<T>, selector: (it: T) => BigDecimal): BigDecimal {
  let sum = BigDecimal.ZERO;
  for (const it of items) sum = sum.add(selector(it));
  return sum;
}

export class MathContext {
  constructor(
    readonly precision: number,
    readonly roundingMode: RoundingMode = RoundingMode.HALF_UP,
  ) {}

  static readonly DECIMAL32 = new MathContext(7, RoundingMode.HALF_EVEN);
  static readonly DECIMAL64 = new MathContext(16, RoundingMode.HALF_EVEN);
  static readonly DECIMAL128 = new MathContext(34, RoundingMode.HALF_EVEN);
  static readonly UNLIMITED = new MathContext(0, RoundingMode.HALF_UP);
}
