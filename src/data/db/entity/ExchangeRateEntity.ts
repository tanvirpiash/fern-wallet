import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';

/** @Keep @Serializable @Entity(tableName = "exchange_rates", primaryKeys = ["baseCurrency", "currency"]) */
export interface ExchangeRateEntity {
  readonly baseCurrency: string;
  readonly currency: string;
  readonly rate: number;
  readonly manualOverride: boolean;
}

export const ExchangeRateEntity = entity<ExchangeRateEntity>('exchange_rates', ['baseCurrency', 'currency'], {
  baseCurrency: Field.string(),
  currency: Field.string(),
  rate: Field.double(),
  manualOverride: Field.boolean().default(false),
});
