/**
 * `java.text.DecimalFormat`, `DecimalFormatSymbols`, `NumberFormat`, `java.math.RoundingMode`
 * and `String.format` (java.util.Formatter) equivalents, faithful to Java's output:
 * HALF_EVEN default rounding, locale grouping/decimal separators.
 *
 *   DecimalFormat("#,##0.00").format(x)               -> new DecimalFormat('#,##0.00').format(x)
 *   "%.2f".format(x) / String.format("%.2f", x)        -> jFormat('%.2f', x)
 *   String.format(Locale.US, "%.1f KB", kb)           -> jFormatLocale(Locale.US, '%.1f KB', kb)
 */
import { Decimal } from 'decimal.js';
import { Locale } from './util';

export enum RoundingMode {
  UP = 'UP',
  DOWN = 'DOWN',
  CEILING = 'CEILING',
  FLOOR = 'FLOOR',
  HALF_UP = 'HALF_UP',
  HALF_DOWN = 'HALF_DOWN',
  HALF_EVEN = 'HALF_EVEN',
  UNNECESSARY = 'UNNECESSARY',
}

export function toDecimalRounding(mode: RoundingMode): Decimal.Rounding {
  switch (mode) {
    case RoundingMode.UP:
      return Decimal.ROUND_UP;
    case RoundingMode.DOWN:
      return Decimal.ROUND_DOWN;
    case RoundingMode.CEILING:
      return Decimal.ROUND_CEIL;
    case RoundingMode.FLOOR:
      return Decimal.ROUND_FLOOR;
    case RoundingMode.HALF_UP:
      return Decimal.ROUND_HALF_UP;
    case RoundingMode.HALF_DOWN:
      return Decimal.ROUND_HALF_DOWN;
    case RoundingMode.HALF_EVEN:
    case RoundingMode.UNNECESSARY:
      return Decimal.ROUND_HALF_EVEN;
  }
}

export class DecimalFormatSymbols {
  groupingSeparator: string;
  decimalSeparator: string;
  minusSign = '-';

  constructor(readonly locale: Locale = Locale.getDefault()) {
    let group = ',';
    let decimal = '.';
    try {
      const parts = new Intl.NumberFormat(locale.toLanguageTag(), { useGrouping: true }).formatToParts(1234567.891);
      group = parts.find((p) => p.type === 'group')?.value ?? ',';
      decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
    } catch {
      // keep defaults
    }
    // Java uses U+00A0 / U+202F for some locales exactly like ICU; keep what Intl returns.
    this.groupingSeparator = group;
    this.decimalSeparator = decimal;
  }

  static getInstance(locale: Locale = Locale.getDefault()): DecimalFormatSymbols {
    return new DecimalFormatSymbols(locale);
  }
}

/** Value with an exact decimal representation of a JS double, like Java's `Double.toString` digits. */
function toDecimal(value: number | Decimal | bigint): Decimal {
  if (value instanceof Decimal) return value;
  if (typeof value === 'bigint') return new Decimal(value.toString());
  return new Decimal(value);
}

export class DecimalFormat {
  private minInt = 1;
  private maxFrac = 0;
  private minFrac = 0;
  private grouping = 0;
  private prefix = '';
  private suffix = '';
  private multiplier = 1;
  roundingMode: RoundingMode = RoundingMode.HALF_EVEN;
  isGroupingUsed = true;
  decimalFormatSymbols: DecimalFormatSymbols;

  constructor(pattern = '#,##0.###', symbols?: DecimalFormatSymbols) {
    this.decimalFormatSymbols = symbols ?? new DecimalFormatSymbols();
    this.applyPattern(pattern);
  }

  applyPattern(pattern: string): void {
    const positive = pattern.split(';')[0];
    const m = /^([^#0,.]*)([#0,.]+)(.*)$/.exec(positive);
    if (!m) throw new Error(`IllegalArgumentException: Malformed pattern "${pattern}"`);
    this.prefix = m[1].replace(/'/g, '');
    let suffix = m[3];
    if (suffix.includes('%')) this.multiplier = 100;
    this.suffix = suffix.replace(/'/g, '');
    const body = m[2];
    const [intPart, fracPart = ''] = body.split('.');
    const lastComma = intPart.lastIndexOf(',');
    this.grouping = lastComma >= 0 ? intPart.length - lastComma - 1 : 0;
    this.isGroupingUsed = this.grouping > 0;
    this.minInt = (intPart.match(/0/g) ?? []).length;
    this.minFrac = (fracPart.match(/0/g) ?? []).length;
    this.maxFrac = fracPart.length;
  }

  setRoundingMode(mode: RoundingMode): void {
    this.roundingMode = mode;
  }

  setMaximumFractionDigits(n: number): void {
    this.maxFrac = n;
    if (this.minFrac > n) this.minFrac = n;
  }

  setMinimumFractionDigits(n: number): void {
    this.minFrac = n;
    if (this.maxFrac < n) this.maxFrac = n;
  }

  get maximumFractionDigits(): number {
    return this.maxFrac;
  }

  set maximumFractionDigits(n: number) {
    this.setMaximumFractionDigits(n);
  }

  get minimumFractionDigits(): number {
    return this.minFrac;
  }

  set minimumFractionDigits(n: number) {
    this.setMinimumFractionDigits(n);
  }

  format(value: number | Decimal | bigint): string {
    if (typeof value === 'number') {
      if (Number.isNaN(value)) return 'NaN';
      if (!Number.isFinite(value)) return (value < 0 ? '-' : '') + '∞';
    }
    let d = toDecimal(value);
    if (this.multiplier !== 1) d = d.times(this.multiplier);
    // Java prints the sign for -0.0 and for negatives that round to zero ("-0.00").
    const negative = d.isNegative();
    d = d.abs().toDecimalPlaces(this.maxFrac, toDecimalRounding(this.roundingMode));
    const isZeroAfterRounding = d.isZero();
    let [intStr, fracStr = ''] = d.toFixed(this.maxFrac).split('.');
    // trim optional fraction digits
    while (fracStr.length > this.minFrac && fracStr.endsWith('0')) fracStr = fracStr.slice(0, -1);
    // integer digits
    intStr = intStr.replace(/^0+/, '');
    if (intStr.length < this.minInt) intStr = intStr.padStart(this.minInt, '0');
    if (this.isGroupingUsed && this.grouping > 0 && intStr.length > this.grouping) {
      const g = this.grouping;
      const parts: string[] = [];
      let i = intStr.length;
      while (i > 0) {
        parts.unshift(intStr.slice(Math.max(0, i - g), i));
        i -= g;
      }
      intStr = parts.join(this.decimalFormatSymbols.groupingSeparator);
    }
    let out = intStr;
    if (fracStr.length > 0) out += this.decimalFormatSymbols.decimalSeparator + fracStr;
    if (out.length === 0) out = '0';
    // Java prints "-0" for negative values that round to zero ("-0.00"); keep that behavior.
    void isZeroAfterRounding;
    const sign = negative ? this.decimalFormatSymbols.minusSign : '';
    return sign + this.prefix + out + this.suffix;
  }

  /** `DecimalFormat.parse(text)` for plain numbers in this format's symbols. */
  parse(text: string): number {
    const s = this.decimalFormatSymbols;
    const normalized = text
      .split(s.groupingSeparator)
      .join('')
      .replace(s.decimalSeparator, '.')
      .replace(this.prefix, '')
      .replace(this.suffix, '')
      .trim();
    const n = parseFloat(normalized);
    if (Number.isNaN(n)) throw new Error(`ParseException: Unparseable number: "${text}"`);
    return n;
  }
}

export const NumberFormat = {
  getInstance(locale: Locale = Locale.getDefault()): DecimalFormat {
    return new DecimalFormat('#,##0.###', new DecimalFormatSymbols(locale));
  },
  getNumberInstance(locale: Locale = Locale.getDefault()): DecimalFormat {
    return new DecimalFormat('#,##0.###', new DecimalFormatSymbols(locale));
  },
};

// ---------------------------------------------------------------- java.util.Formatter

const SPEC = /%(\d+\$)?([-#+ 0,(<]*)?(\d+)?(\.\d+)?([bBhHsScCdoxXeEfgGaAtT%n])/g;

/** Kotlin `"fmt".format(args)` / `String.format(fmt, args)` — uses `Locale.getDefault()`. */
export function jFormat(format: string, ...args: unknown[]): string {
  return jFormatLocale(Locale.getDefault(), format, ...args);
}

/** `String.format(locale, fmt, args)` */
export function jFormatLocale(locale: Locale | null, format: string, ...args: unknown[]): string {
  const symbols = new DecimalFormatSymbols(locale ?? Locale.US);
  let ordinary = 0;
  return format.replace(
    SPEC,
    (
      _m,
      argIndex: string | undefined,
      flags = '',
      width: string | undefined,
      precision: string | undefined,
      conv: string,
    ) => {
      if (conv === '%') return '%';
      if (conv === 'n') return '\n';
      const idx = argIndex ? parseInt(argIndex, 10) - 1 : ordinary++;
      const arg = args[idx];
      let s: string;
      const prec = precision ? parseInt(precision.slice(1), 10) : undefined;
      switch (conv) {
        case 'd': {
          const n = typeof arg === 'bigint' ? arg : Math.trunc(Number(arg));
          const neg = Number(n) < 0;
          let digits = (neg ? -Number(n) : Number(n)).toString();
          if (flags.includes(',')) digits = new DecimalFormat('#,##0', symbols).format(Number(digits));
          s = (neg ? '-' : flags.includes('+') ? '+' : '') + digits;
          break;
        }
        case 'f': {
          const n = toDecimal(arg as number);
          const p = prec ?? 6;
          const df = new DecimalFormat(flags.includes(',') ? '#,##0' : '0', symbols);
          df.setMinimumFractionDigits(p);
          df.setMaximumFractionDigits(p);
          df.setRoundingMode(RoundingMode.HALF_UP); // java.util.Formatter uses HALF_UP
          s = df.format(n);
          if (flags.includes('+') && !s.startsWith('-')) s = '+' + s;
          break;
        }
        case 'e':
        case 'E': {
          s = Number(arg)
            .toExponential(prec ?? 6)
            .replace(/e([+-])(\d)$/, 'e$10$2');
          if (conv === 'E') s = s.toUpperCase();
          break;
        }
        case 'x':
        case 'X':
          s = (Number(arg) >>> 0).toString(16);
          if (conv === 'X') s = s.toUpperCase();
          break;
        case 'o':
          s = (Number(arg) >>> 0).toString(8);
          break;
        case 'c':
          s = typeof arg === 'number' ? String.fromCharCode(arg) : String(arg);
          break;
        case 'b':
        case 'B':
          s = String(arg != null && arg !== false);
          break;
        default:
          s = arg === null || arg === undefined ? 'null' : String(arg);
          if (prec !== undefined) s = s.slice(0, prec);
          if (conv === 'S') s = s.toUpperCase();
      }
      if (width) {
        const w = parseInt(width, 10);
        if (s.length < w) {
          if (flags.includes('-')) s = s.padEnd(w, ' ');
          else if (flags.includes('0') && /[dfxXoeE]/.test(conv)) {
            const neg = s.startsWith('-');
            s = (neg ? '-' : '') + s.slice(neg ? 1 : 0).padStart(w - (neg ? 1 : 0), '0');
          } else s = s.padStart(w, ' ');
        }
      }
      return s;
    },
  );
}
