import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { deleteAllRates } from '@ivy/features/exchange-rates/data/exchangeRates';

/**
 * NOTE(port): domain pass D2a — thin adapter over `@ivy/features/exchange-rates/data/exchangeRates` (which skips the
 * rows `ExchangeRateMapper` rejected) with the one method the legacy code still calls (`LogoutLogic`); goes with D3.
 */
export class ExchangeRatesRepository {
  static readonly Tag = Context.Service<ExchangeRatesRepository>('com.ivy.data.repository.ExchangeRatesRepository');
  static readonly layer: Layer.Layer<ExchangeRatesRepository> = injectable(
    ExchangeRatesRepository.Tag,
    () => [] as const,
    () => new ExchangeRatesRepository(),
  );

  deleteAll(): Effect.Effect<void> {
    return Effect.promise(() => deleteAllRates());
  }
}
