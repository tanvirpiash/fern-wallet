import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { Timber } from '@ivy/android/util/Log';
import { injectable } from '@ivy/di/Hilt';
import { associateBy, mapNotNull, mapValues } from '@ivy/kotlin/collections';
import { kContains, kDistinct } from '@ivy/kotlin/equals';
import { takeIf } from '@ivy/kotlin/Kotlin';
import { ExchangeRate } from '@ivy/data/model/ExchangeRate';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';

export class SyncExchangeRatesUseCase {
  static readonly Tag = Context.Service<SyncExchangeRatesUseCase>(
    'com.ivy.domain.usecase.exchange.SyncExchangeRatesUseCase',
  );
  static readonly layer: Layer.Layer<SyncExchangeRatesUseCase> = injectable(
    SyncExchangeRatesUseCase.Tag,
    () => [ExchangeRatesRepository] as const,
    (repository) => new SyncExchangeRatesUseCase(repository),
  );

  constructor(private readonly repository: ExchangeRatesRepository) {}

  sync(baseCurrency: AssetCode): Effect.Effect<Result.Result<void, string>> {
    return Effect.result(
      Effect.gen({ self: this }, function* () {
        const eurRates = mapValues(
          associateBy(
            yield* Effect.fromResult(yield* this.repository.fetchEurExchangeRates()),
            (it: ExchangeRate) => it.currency,
          ),
          (it) => it.value.rate,
        );

        /* At this point we must have non-empty EUR rates
           Now we must convert them to base currency

        "eur": {
            "bgn": 1.955902,
            "usd": 1.062366,
        }
         */
        const eurToBaseRate = eurRates.get(baseCurrency) ?? null;
        if (!(eurToBaseRate != null)) return yield* Effect.fail(`EUR to ${baseCurrency.code} rate not found.`);

        const baseCurrencyRates = mapNotNull(eurRates, ([target, rate]) =>
          Result.getOrNull(
            Result.gen(function* () {
              const baseTargetRate = rate.value / eurToBaseRate.value;
              return ExchangeRate({
                baseCurrency: baseCurrency,
                currency: target,
                rate: yield* PositiveDouble.from(baseTargetRate),
                manualOverride: false,
              });
            }),
          ),
        );
        Timber.d(`Updating exchange rates: ${JSON.stringify(baseCurrencyRates)}`);
        // NOTE(port): `.toSet()` of data classes → a distinct list checked with `kContains` (structural equality)
        const manuallyOverridden = kDistinct(
          (yield* this.repository.findAllManuallyOverridden()).map((it: ExchangeRate) => this.identifier(it)),
        );
        const newRatesToSave = mapNotNull(baseCurrencyRates, (newRate) => {
          const hasManualOverride = kContains(manuallyOverridden, this.identifier(newRate));
          // Only save exchange rates that are not overridden
          return takeIf(newRate, () => !hasManualOverride);
        });
        yield* this.repository.saveManyRates(newRatesToSave);
      }),
    );
  }

  private identifier(self: ExchangeRate): SyncExchangeRatesUseCase.AssetCodeId {
    return SyncExchangeRatesUseCase.AssetCodeId({
      baseCurrency: self.baseCurrency,
      currency: self.currency,
    });
  }
}

export namespace SyncExchangeRatesUseCase {
  export interface AssetCodeId {
    readonly baseCurrency: AssetCode;
    readonly currency: AssetCode;
  }

  export function AssetCodeId(p: AssetCodeId): AssetCodeId {
    return p;
  }
}
