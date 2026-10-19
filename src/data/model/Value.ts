import type { AssetCode } from './primitive/AssetCode';
import type { NonZeroDouble } from './primitive/NonZeroDouble';
import type { PositiveDouble } from './primitive/PositiveDouble';

/**
 * Represents monetary value. (like 10 USD, 5 EUR, 0.005 BTC, 12 GOLD_GRAM)
 */
export interface PositiveValue {
  readonly amount: PositiveDouble;
  readonly asset: AssetCode;
}

export function PositiveValue(p: PositiveValue): PositiveValue {
  return p;
}

export interface Value {
  readonly amount: NonZeroDouble;
  readonly asset: AssetCode;
}

export function Value(p: Value): Value {
  return p;
}
