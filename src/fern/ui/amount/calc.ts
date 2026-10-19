/**
 * Pure amount-entry / calculator logic behind `useAmountInput` + `Keypad`. The expression is kept in a canonical
 * form ('.' decimal point, operators `+ − × ÷`) and only localized for display.
 */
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
  | 'equals';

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
  while (i > 0 && !isOperator(expr[i - 1])) i--;
  return expr.slice(i);
}

/** Applies one key press. */
export function pressKey(expr: string, key: AmountKey, maxDecimals = 2): string {
  const num = currentNumber(expr);
  switch (key) {
    case 'back':
      return expr.slice(0, -1);
    case 'clear':
      return '';
    case 'dot':
      if (num.includes('.') || maxDecimals === 0) return expr;
      return num === '' ? `${expr}0.` : `${expr}.`;
    case 'equals': {
      const v = evaluate(expr);
      return v == null ? expr : fromNumber(v, maxDecimals);
    }
    case 'plus':
    case 'minus':
    case 'times':
    case 'divide': {
      if (expr === '') return expr;
      let base = expr;
      const last = base[base.length - 1];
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
      if (num === '0') return expr.slice(0, -1) + key;
      if (num.length >= MAX_INT_DIGITS) return expr;
      return expr + key;
    }
  }
}

/** Evaluates `a op b op c…` with × ÷ before + −. A trailing operator/dot is ignored. Null when invalid. */
export function evaluate(expr: string): number | null {
  let e = expr;
  while (e.length > 0 && (isOperator(e[e.length - 1]) || e[e.length - 1] === '.')) e = e.slice(0, -1);
  if (e === '') return null;
  const nums: number[] = [];
  const ops: string[] = [];
  let buf = '';
  for (const ch of e) {
    if (isOperator(ch)) {
      if (buf === '') return null;
      nums.push(Number(buf));
      ops.push(ch);
      buf = '';
    } else {
      buf += ch;
    }
  }
  nums.push(Number(buf));
  if (nums.some((n) => !Number.isFinite(n))) return null;

  // × ÷ first
  const terms: number[] = [nums[0]];
  const addOps: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const n = nums[i + 1];
    if (op === '×') terms[terms.length - 1] *= n;
    else if (op === '÷') {
      if (n === 0) return null;
      terms[terms.length - 1] /= n;
    } else {
      addOps.push(op);
      terms.push(n);
    }
  }
  let result = terms[0];
  for (let i = 0; i < addOps.length; i++) result = addOps[i] === '+' ? result + terms[i + 1] : result - terms[i + 1];
  return Math.round(result * 1e8) / 1e8;
}

/** Number → canonical expression (no trailing zeros), rounded to `maxDecimals`. */
export function fromNumber(n: number | null, maxDecimals = 2): string {
  if (n == null || !Number.isFinite(n)) return '';
  const fixed = n.toFixed(maxDecimals);
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

function groupInt(int: string, grouping: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, grouping);
}

/** Localized display: grouped integer parts, local decimal separator, spaced operators. */
export function formatExpression(expr: string, decimalSep = '.', groupingSep = ','): string {
  let out = '';
  let buf = '';
  const flush = (): void => {
    if (buf === '') return;
    const [int, dec] = buf.split('.');
    out += groupInt(int, groupingSep) + (dec !== undefined ? decimalSep + dec : '');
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
