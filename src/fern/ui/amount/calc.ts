/**
 * Pure amount-entry / calculator logic behind `useAmountInput` + `Keypad`. The expression is kept in a canonical
 * form ('.' decimal point, operators `+ − × ÷`, a leading ASCII '-' for a negative amount) and only localized for
 * display.
 *
 * Rounding (user decision 2026-10-25): a typed / calculated result rounds HALF_UP to the allowed decimals, like a
 * pocket calculator (0.25 ÷ 2 = 0.13); amounts handed in (`fromNumber`: a stored value to edit) round HALF_EVEN like
 * their display. Conversions elsewhere stay HALF_EVEN.
 */
import { Decimal } from 'decimal.js';

export type AmountKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'dot'
  | 'back'
  | 'clear'
  | 'plus'
  | 'minus'
  | 'times'
  | 'divide'
  | 'equals'
  /** ± : negate the amount (Kotlin `AmountModal` "+/-", only where negatives are allowed) */
  | 'sign';

const OPS = { plus: '+', minus: '−', times: '×', divide: '÷' } as const;
const OP_CHARS = new Set<string>(Object.values(OPS));
const MAX_INT_DIGITS = 12;

export function isOperator(ch: string): boolean {
  return OP_CHARS.has(ch);
}

export function hasOperator(expr: string): boolean {
  return [...expr].some(isOperator);
}

function currentNumber(expr: string): string {
  let i = expr.length;
  while (i > 0 && !isOperator(expr[i - 1]!)) i--;
  return expr.slice(i);
}

const DIGIT_KEYS = new Set<AmountKey>(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);

/** The keypad's state: the expression and whether it is the result of "=" (the next digit starts a new number). */
export interface CalcState {
  readonly expr: string;
  readonly result: boolean;
}

/**
 * Applies one key press like a calculator: right after "=" a digit or the decimal key starts a new number, an operator
 * continues from the result (and ± negates it); everything else as `pressKey`.
 */
export function pressCalcKey(state: CalcState, key: AmountKey, maxDecimals = 2): CalcState {
  if (state.result && (DIGIT_KEYS.has(key) || key === 'dot')) {
    return { expr: pressKey('', key, maxDecimals), result: false };
  }
  const expr = pressKey(state.expr, key, maxDecimals);
  if (key === 'equals') return { expr, result: expr !== '' && evaluate(state.expr, maxDecimals) != null };
  if (key === 'sign') return { expr, result: state.result && expr !== '' };
  return { expr, result: false };
}

/** Applies one key press. */
export function pressKey(expr: string, key: AmountKey, maxDecimals = 2): string {
  const num = currentNumber(expr);
  switch (key) {
    case 'back': {
      const out = expr.slice(0, -1);
      return out === '-' ? '' : out;
    }
    case 'sign': {
      // Kotlin toggles a leading '-' on a non-empty amount; with an operator the whole result is negated
      if (expr === '') return expr;
      if (hasOperator(expr)) {
        const v = evaluate(expr, maxDecimals);
        return v == null ? expr : fromNumber(v === 0 ? 0 : -v, maxDecimals);
      }
      return expr.startsWith('-') ? expr.slice(1) : `-${expr}`;
    }
    case 'clear':
      return '';
    case 'dot':
      if (num.includes('.') || maxDecimals === 0) return expr;
      return num === '' ? `${expr}0.` : `${expr}.`;
    case 'equals': {
      const v = evaluate(expr, maxDecimals);
      return v == null ? expr : fromNumber(v, maxDecimals);
    }
    case 'plus':
    case 'minus':
    case 'times':
    case 'divide': {
      if (expr === '') return expr;
      let base = expr;
      const last = base[base.length - 1]!;
      if (isOperator(last)) base = base.slice(0, -1);
      else if (last === '.') base = base.slice(0, -1);
      return base + OPS[key];
    }
    default: {
      const dot = num.indexOf('.');
      if (dot >= 0) {
        if (num.length - dot - 1 >= maxDecimals) return expr;
        return expr + key;
      }
      if (num === '0' || num === '-0') return expr.slice(0, -1) + key;
      if (num.replace('-', '').length >= MAX_INT_DIGITS) return expr;
      return expr + key;
    }
  }
}

/** Decimal arithmetic for the keypad: 0.1 × 3 = 0.3, 5.35 ÷ 2 = 2.675 (binary doubles leave residues). */
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });
type Dec = InstanceType<typeof D>;

/** Results from 10^15 on are rejected (beyond what an amount can be; doubles lose the cents there). */
const MAX_RESULT = new D(10).pow(15);

/** The exact decimal result of `a op b op c…` (× ÷ before + −), or null when invalid / too big. */
function evaluateDecimal(expr: string): Dec | null {
  let e = expr;
  while (e.length > 0 && (isOperator(e[e.length - 1]!) || e[e.length - 1] === '.')) e = e.slice(0, -1);
  if (e === '') return null;
  const nums: Dec[] = [];
  const ops: string[] = [];
  let buf = '';
  const push = (): boolean => {
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(buf)) return false;
    nums.push(new D(buf));
    buf = '';
    return true;
  };
  for (const ch of e) {
    if (isOperator(ch)) {
      if (!push()) return null;
      ops.push(ch);
    } else {
      buf += ch;
    }
  }
  if (!push()) return null;

  // × ÷ first (nums has one number more than ops)
  const terms: Dec[] = [nums[0]!];
  const addOps: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    const n = nums[i + 1]!;
    const last = terms.length - 1;
    if (op === '×') terms[last] = terms[last]!.times(n);
    else if (op === '÷') {
      if (n.isZero()) return null;
      terms[last] = terms[last]!.dividedBy(n);
    } else {
      addOps.push(op);
      terms.push(n);
    }
  }
  let result = terms[0]!;
  for (let i = 0; i < addOps.length; i++) {
    result = addOps[i] === '+' ? result.plus(terms[i + 1]!) : result.minus(terms[i + 1]!);
  }
  return result.abs().greaterThanOrEqualTo(MAX_RESULT) ? null : result;
}

type Rounding = typeof Decimal.ROUND_HALF_EVEN | typeof Decimal.ROUND_HALF_UP;

/** `value` rounded (HALF_EVEN by default) to `decimals` as a plain decimal string ('0' instead of '-0'). */
function roundedText(value: Dec, decimals: number, rounding: Rounding = Decimal.ROUND_HALF_EVEN): string {
  const fixed = value.toDecimalPlaces(decimals, rounding).toFixed(decimals);
  const trimmed = fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
  return trimmed === '-0' ? '0' : trimmed;
}

/**
 * Evaluates `a op b op c…` with × ÷ before + − in decimal arithmetic; a trailing operator/dot is ignored. The result
 * is rounded HALF_UP to `maxDecimals` (default 12: exact for any typed amount; 0.25 ÷ 2 = 0.13 with 2). Null when
 * invalid, on a division by zero or when the result is 10^15 or more. Never -0.
 */
export function evaluate(expr: string, maxDecimals = 12): number | null {
  const result = evaluateDecimal(expr);
  return result == null ? null : Number(roundedText(result, maxDecimals, Decimal.ROUND_HALF_UP));
}

/** Number → canonical expression (no trailing zeros, never an exponent or '-0'), rounded HALF_EVEN to `maxDecimals`. */
export function fromNumber(n: number | null, maxDecimals = 2): string {
  if (n == null || !Number.isFinite(n) || Math.abs(n) >= 1e15) return '';
  return roundedText(new D(n), maxDecimals);
}

/** Whether an amount sheet may confirm `value` (null = empty input). */
export function canConfirmAmount(
  value: number | null,
  rules: {
    /** an empty input can't be confirmed (default true) */
    readonly requireValue?: boolean;
    /** only amounts > 0 */
    readonly requirePositive?: boolean;
    /** negative amounts allowed (account balance); otherwise e.g. "5 − 8" can't be confirmed */
    readonly allowNegative?: boolean;
  },
): boolean {
  if (value == null) return rules.requireValue === false && rules.requirePositive !== true;
  if (rules.requirePositive === true) return value > 0;
  return value >= 0 || rules.allowNegative === true;
}

function groupInt(int: string, grouping: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, grouping);
}

/** Localized display: grouped integer parts, local decimal separator, spaced operators, a leading `−` sign. */
export function formatExpression(expr: string, decimalSep = '.', groupingSep = ','): string {
  let out = '';
  let buf = '';
  const flush = (): void => {
    if (buf === '') return;
    const negative = buf.startsWith('-');
    const [int = '', dec] = (negative ? buf.slice(1) : buf).split('.');
    out += (negative ? '−' : '') + groupInt(int, groupingSep) + (dec !== undefined ? decimalSep + dec : '');
    buf = '';
  };
  for (const ch of expr) {
    if (isOperator(ch)) {
      flush();
      out += ` ${ch} `;
    } else {
      buf += ch;
    }
  }
  flush();
  return out;
}
