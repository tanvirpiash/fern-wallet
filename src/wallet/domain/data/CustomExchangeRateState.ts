// @Immutable
export interface CustomExchangeRateState {
  readonly showCard: boolean;
  readonly toCurrencyCode: string | null;
  readonly fromCurrencyCode: string | null;
  readonly exchangeRate: number;
  readonly convertedAmount: number | null;
}

export function CustomExchangeRateState(p: Partial<CustomExchangeRateState> = {}): CustomExchangeRateState {
  return {
    showCard: false,
    toCurrencyCode: null,
    fromCurrencyCode: null,
    exchangeRate: 1.0,
    convertedAmount: null,
    ...p,
  };
}
