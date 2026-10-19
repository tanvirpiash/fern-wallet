import type { ExchangeRateEntity } from '@ivy/data/db/entity/ExchangeRateEntity';
import { ExchangeRate } from '@ivy/legacy/datamodel/ExchangeRate';

export function toLegacyDomain(self: ExchangeRateEntity): ExchangeRate {
  return ExchangeRate({
    baseCurrency: self.baseCurrency,
    currency: self.currency,
    rate: self.rate,
  });
}
