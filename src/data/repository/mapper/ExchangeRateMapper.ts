import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { mapNotNull } from '@ivy/kotlin/collections';
import { ExchangeRateEntity } from '../../db/entity/ExchangeRateEntity';
import { ExchangeRate } from '../../model/ExchangeRate';
import { AssetCode } from '../../model/primitive/AssetCode';
import { PositiveDouble } from '../../model/primitive/PositiveDouble';
import type { ExchangeRatesResponse } from '../../remote/responses/ExchangeRatesResponse';

export class ExchangeRateMapper {
  static readonly Tag = Context.Service<ExchangeRateMapper>('com.ivy.data.repository.mapper.ExchangeRateMapper');
  static readonly layer: Layer.Layer<ExchangeRateMapper> = injectable(
    ExchangeRateMapper.Tag,
    () => [] as const,
    () => new ExchangeRateMapper(),
  );

  /**
   * `fun ExchangeRateEntity.toDomain(): Either<String, ExchangeRate>`
   * `fun ExchangeRatesResponse.toDomain(): Either<String, List<ExchangeRate>>`
   */
  toDomain(self: ExchangeRateEntity): Result.Result<ExchangeRate, string>;
  toDomain(self: ExchangeRatesResponse): Result.Result<ExchangeRate[], string>;
  toDomain(
    self: ExchangeRateEntity | ExchangeRatesResponse,
  ): Result.Result<ExchangeRate, string> | Result.Result<ExchangeRate[], string> {
    if ('rates' in self) {
      const response = self;
      return Result.gen(function* () {
        const domainRates = mapNotNull(Object.entries(response.rates), ([currency, rate]) =>
          Result.getOrNull(
            Result.gen(function* () {
              return ExchangeRate({
                baseCurrency: AssetCode.EUR,
                currency: yield* AssetCode.from(currency),
                rate: yield* PositiveDouble.from(rate),
                manualOverride: false,
              });
            }),
          ),
        );
        if (!(domainRates.length > 0)) return yield* Result.fail('Failed to map exchange rates to domain');
        return domainRates;
      });
    }
    const entity = self;
    return Result.gen(function* () {
      return ExchangeRate({
        baseCurrency: yield* AssetCode.from(entity.baseCurrency),
        currency: yield* AssetCode.from(entity.currency),
        rate: yield* PositiveDouble.from(entity.rate),
        manualOverride: entity.manualOverride,
      });
    });
  }

  /** `fun ExchangeRate.toEntity(): ExchangeRateEntity` */
  toEntity(self: ExchangeRate): ExchangeRateEntity {
    return ExchangeRateEntity.create({
      baseCurrency: self.baseCurrency.code,
      currency: self.currency.code,
      rate: self.rate.value,
      manualOverride: self.manualOverride,
    });
  }
}
