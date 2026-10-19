import { Field, serializable } from '@ivy/kotlinx/serialization';

/** @Serializable @Keep */
export interface ExchangeRatesResponse {
  readonly date: string;
  /** @SerialName("eur") */
  readonly rates: Readonly<Record<string, number>>;
}

export const ExchangeRatesResponse = serializable<ExchangeRatesResponse>({
  date: Field.string(),
  rates: Field.map(Field.double()).named('eur'),
});
