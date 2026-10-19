import type { AssetCode } from './primitive/AssetCode';
import type { PositiveDouble } from './primitive/PositiveDouble';

export interface ExchangeRate {
  readonly baseCurrency: AssetCode;
  readonly currency: AssetCode;
  readonly rate: PositiveDouble;
  readonly manualOverride: boolean;
}

export function ExchangeRate(p: ExchangeRate): ExchangeRate {
  return p;
}
