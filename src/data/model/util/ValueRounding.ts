import { BigDecimal, RoundingMode } from '@ivy/java/math';
import { PositiveDouble } from '../primitive/PositiveDouble';
import { PositiveValue } from '../Value';

export function round(self: PositiveValue, decimalPlaces: number): PositiveValue {
  return PositiveValue({
    amount: PositiveDouble.unsafe(roundTo(self.amount.value, decimalPlaces)),
    asset: self.asset,
  });
}

export function roundTo(self: number, decimalPlaces: number): number {
  return new BigDecimal(self).setScale(decimalPlaces, RoundingMode.HALF_EVEN).toDouble();
}
