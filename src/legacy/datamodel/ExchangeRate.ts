import { ExchangeRateEntity } from '@ivy/data/db/entity/ExchangeRateEntity';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface ExchangeRate {
  readonly baseCurrency: string;
  readonly currency: string;
  readonly rate: number;
}

/** @deprecated Legacy data model. Will be deleted */
export function ExchangeRate(p: ExchangeRate): ExchangeRate {
  return p;
}

export function toEntity(self: ExchangeRate): ExchangeRateEntity {
  return ExchangeRateEntity.create({
    baseCurrency: self.baseCurrency,
    currency: self.currency,
    rate: self.rate,
  });
}
