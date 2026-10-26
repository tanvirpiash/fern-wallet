/**
 * Money arithmetic as the Kotlin app did it with `java.math.BigDecimal` (Kotlin operators), on decimal.js. Only what
 * the ported domain logic uses:
 *
 *   Money.of(12.5)        Kotlin `Double.toBigDecimal()` = BigDecimal(Double.toString()): 100.0 → "100.0" (scale 1)
 *   a.plus(b) / a.minus(b)  scale = max(scale a, scale b)
 *   a.times(b)            scale = scale a + scale b
 *   a.div(b)              Kotlin `/` = divide(b, HALF_EVEN): the result keeps a's scale (10.0 / 3 = 3.3)
 *   a.divPrecise(b)       `divide(b, MathContext.DECIMAL128)` (conversions: 10.0 / 150 = 0.0666…, not 0.1)
 *   a.setScale(2)         `setScale(2, HALF_EVEN)`
 *   a.equals(b)           Kotlin `==` = BigDecimal.equals: value AND scale (0.0 != 0)
 *   a.toNumber()          `toDouble()`
 *
 * Values are exact (1000 significant digits); `toString()` is the plain form with the scale (`toPlainString()`).
 */
import { Decimal } from 'decimal.js';
import { doubleToString } from '@fern/core/doubleToString';

const D = Decimal.clone({ precision: 1000, toExpNeg: -1e9, toExpPos: 1e9 });
/** `MathContext.DECIMAL128`: 34 significant digits, HALF_EVEN, one rounding (dividing at 1000 digits first was slow). */
const D128 = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_EVEN, toExpNeg: -1e9, toExpPos: 1e9 });
type Dec = InstanceType<typeof D>;

/** The scale of a decimal literal ("1.50" → 2, "1E+3" → -3, "1.0E10" → -9), like `BigDecimal(String)`. */
function scaleOf(text: string): number {
  const m = /^[+-]?(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text.trim());
  if (!m) throw new Error(`NumberFormatException: Character array is missing "exponent" mark 'e' or 'E'. (${text})`);
  return (m[2]?.length ?? 0) - (m[3] ? parseInt(m[3], 10) : 0);
}

/** Rounds to a negative scale (multiples of 10^-scale), HALF_EVEN. */
function roundToScale(value: Dec, scale: number): Dec {
  if (scale >= 0) return value.toDecimalPlaces(scale, Decimal.ROUND_HALF_EVEN);
  const factor = new D(10).pow(-scale);
  return value.dividedBy(factor).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).times(factor);
}

export class Money {
  private constructor(
    /** the exact value */
    readonly value: Dec,
    /** the Java scale (digits after the point; negative = trailing zeros of an exponent form) */
    readonly scale: number,
  ) {}

  /** `BigDecimal.ZERO` (scale 0) */
  static readonly ZERO = new Money(new D(0), 0);

  /** Kotlin `Double.toBigDecimal()`: the value of `Double.toString()` with its scale. Throws on NaN / Infinity. */
  static of(amount: number): Money {
    return Money.parse(doubleToString(amount));
  }

  /** `BigDecimal(text)` */
  static parse(text: string): Money {
    const scale = scaleOf(text);
    return new Money(new D(text.trim()), scale);
  }

  /** An exact value with a given scale (e.g. a `BigDecimal`'s value and scale). */
  static exact(value: string, scale: number): Money {
    return new Money(new D(value), scale);
  }

  /** Kotlin `sumOf { }` over BigDecimal: ZERO + each, in order. */
  static sum<T>(items: Iterable<T>, selector: (it: T) => Money): Money {
    let sum = Money.ZERO;
    for (const it of items) sum = sum.plus(selector(it));
    return sum;
  }

  plus(other: Money): Money {
    return new Money(this.value.plus(other.value), Math.max(this.scale, other.scale));
  }

  minus(other: Money): Money {
    return new Money(this.value.minus(other.value), Math.max(this.scale, other.scale));
  }

  times(other: Money): Money {
    return new Money(this.value.times(other.value), this.scale + other.scale);
  }

  /** Kotlin `a / b` = `a.divide(b, RoundingMode.HALF_EVEN)`: rounded to this scale. Throws on a zero divisor. */
  div(other: Money): Money {
    if (other.value.isZero()) throw new Error('ArithmeticException: / by zero');
    return new Money(roundToScale(this.value.dividedBy(other.value), this.scale), this.scale);
  }

  /**
   * `divide(b, MathContext.DECIMAL128)`: 34 significant digits, HALF_EVEN, at least this scale. For conversions — Kotlin's
   * `/` (`div`) keeps this scale, so 10.0 JPY / 150 became 0.1 USD and 3.0 / 150 became 0.0. Throws on a zero divisor.
   */
  divPrecise(other: Money): Money {
    if (other.value.isZero()) throw new Error('ArithmeticException: / by zero');
    const quotient = new D(new D128(this.value).dividedBy(other.value));
    return new Money(quotient, Math.max(this.scale, quotient.decimalPlaces()));
  }

  /** `setScale(scale, RoundingMode.HALF_EVEN)` */
  setScale(scale: number): Money {
    return new Money(roundToScale(this.value, scale), scale);
  }

  negate(): Money {
    return new Money(this.value.negated(), this.scale);
  }

  abs(): Money {
    return new Money(this.value.abs(), this.scale);
  }

  /** Kotlin `==` on BigDecimal: same value and same scale. */
  equals(other: Money): boolean {
    return this.scale === other.scale && this.value.equals(other.value);
  }

  compareTo(other: Money): number {
    return this.value.comparedTo(other.value);
  }

  toNumber(): number {
    return this.value.toNumber();
  }

  /** `toPlainString()` */
  toString(): string {
    return this.scale > 0 ? this.value.toFixed(this.scale) : this.value.toFixed(0);
  }
}

/**
 * The sum of amounts in decimal arithmetic, as a number: 0.1 + 0.2 = 0.3 (a plain `+` gives 0.30000000000000004,
 * which turns "spent 0.3 of 0.3" into "exceeded"). Non-finite values are summed as plain numbers.
 */
export function exactSum(values: Iterable<number>): number {
  const list = [...values];
  if (!list.every(Number.isFinite)) return list.reduce((a, b) => a + b, 0);
  const sum = new MoneySum();
  for (const value of list) sum.add(value);
  return sum.toMoney().toNumber();
}

/**
 * `Money.of(amount)` as an integer at its scale (`[units, scale]`), or null where that isn't exact: the exponent forms
 * (below 0.001 or from 10^7 on), more than 15 digits.
 */
function unitsOf(amount: number): readonly [number, number] | null {
  // `Double.toString`: an integer below 10^7 is "N.0" (scale 1)
  if (Number.isInteger(amount)) return Math.abs(amount) < 1e7 ? [amount * 10, 1] : null;
  const abs = Math.abs(amount);
  if (abs < 1e-3 || abs >= 1e7) return null;
  const text = String(amount); // plain here: what `doubleToString` returns
  const dot = text.indexOf('.');
  const digits = text.length - (amount < 0 ? 2 : 1);
  if (dot < 0 || digits > 15) return null;
  return [Number(text.slice(0, dot) + text.slice(dot + 1)), text.length - dot - 1];
}

/**
 * `Money.sum` of many amounts without decimal.js per amount: the same value and scale (exact sums don't depend on the
 * order; the scale is the largest). Amounts are kept as one safe integer at the running scale; one that can't be (see
 * `unitsOf`, or the integer would overflow) and `Money` values (converted amounts) are summed as `Money` beside it.
 */
export class MoneySum {
  private units = 0;
  private scale = 0;
  private rest: Money | null = null;

  /** Adds `Money.of(amount)`. */
  add(amount: number): void {
    this.addSigned(amount, 1);
  }

  /** Subtracts `Money.of(amount)`. */
  subtract(amount: number): void {
    this.addSigned(amount, -1);
  }

  addMoney(value: Money): void {
    this.rest = (this.rest ?? Money.ZERO).plus(value);
  }

  private addSigned(amount: number, sign: 1 | -1): void {
    const parsed = unitsOf(amount);
    if (parsed != null) {
      const [units, scale] = parsed;
      const target = Math.max(scale, this.scale);
      const current = this.units * 10 ** (target - this.scale);
      const next = current + sign * units * 10 ** (target - scale);
      if (Number.isSafeInteger(current) && Number.isSafeInteger(next)) {
        this.units = next;
        this.scale = target;
        return;
      }
    }
    const money = Money.of(amount);
    this.addMoney(sign < 0 ? money.negate() : money);
  }

  toMoney(): Money {
    const negative = this.units < 0;
    const digits = String(Math.abs(this.units)).padStart(this.scale + 1, '0');
    const point = digits.length - this.scale;
    const text = `${negative ? '-' : ''}${digits.slice(0, point)}${this.scale > 0 ? `.${digits.slice(point)}` : ''}`;
    const fast = Money.parse(text);
    return this.rest != null ? fast.plus(this.rest) : fast;
  }
}
