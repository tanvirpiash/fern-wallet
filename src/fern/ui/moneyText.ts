/**
 * The text of a `MoneyText`: a sign (`+` / `−` / none) and the formatted absolute amount.
 *
 *   moneyParts(-12.5, 'EUR', {})                    // { sign: '−', number: '12.50' }
 *   moneyParts(0, 'EUR', { kind: 'expense' })       // { sign: '', number: '0.00' }  (an amount shown as zero has no sign)
 */
import { formatAmount, shortenAmount, shouldShortAmount } from '@fern/core/money/format';

export type MoneyKind = 'income' | 'expense' | 'transfer' | 'neutral';

export function moneyParts(
  amount: number,
  currency: string,
  {
    kind = 'neutral',
    showSign = kind === 'income' || kind === 'expense',
    compact = false,
  }: { readonly kind?: MoneyKind; readonly showSign?: boolean; readonly compact?: boolean },
): { readonly sign: '+' | '−' | ''; readonly number: string } {
  const abs = Math.abs(amount);
  const number = compact && shouldShortAmount(abs) ? shortenAmount(abs) : formatAmount(abs, currency);
  if (!/[1-9]/.test(number)) return { sign: '', number };
  const sign = showSign ? (kind === 'income' ? '+' : kind === 'expense' ? '−' : '') : amount < 0 ? '−' : '';
  return { sign, number };
}
