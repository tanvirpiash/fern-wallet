import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { injectable } from '@ivy/di/Hilt';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';

/**
 * Transitional adapter (iteration 9): the Effect API the not-yet-migrated ViewModels call, over the Expo-native
 * `syncExchangeRates` (`src/features/exchange-rates`). Goes away with its last caller.
 */
export class SyncExchangeRatesUseCase {
  static readonly Tag = Context.Service<SyncExchangeRatesUseCase>(
    'com.ivy.domain.usecase.exchange.SyncExchangeRatesUseCase',
  );
  static readonly layer: Layer.Layer<SyncExchangeRatesUseCase> = injectable(
    SyncExchangeRatesUseCase.Tag,
    () => [] as const,
    () => new SyncExchangeRatesUseCase(),
  );

  sync(baseCurrency: AssetCode): Effect.Effect<Result.Result<void, string>> {
    return Effect.promise(() =>
      syncExchangeRates(baseCurrency.code).then(
        () => Result.succeed(undefined),
        (e: unknown) => Result.fail(e instanceof Error ? e.message : String(e)),
      ),
    );
  }
}
