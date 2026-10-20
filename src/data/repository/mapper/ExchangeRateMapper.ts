import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { ExchangeRateEntity } from '../../db/entity/ExchangeRateEntity';
import { ExchangeRate } from '../../model/ExchangeRate';
import { AssetCode } from '../../model/primitive/AssetCode';
import { PositiveDouble } from '../../model/primitive/PositiveDouble';

export class ExchangeRateMapper {
  static readonly Tag = Context.Service<ExchangeRateMapper>('com.ivy.data.repository.mapper.ExchangeRateMapper');
  static readonly layer: Layer.Layer<ExchangeRateMapper> = injectable(
    ExchangeRateMapper.Tag,
    () => [] as const,
    () => new ExchangeRateMapper(),
  );

  /** `fun ExchangeRateEntity.toDomain(): Either<String, ExchangeRate>` (the response mapping moved to src/features/exchange-rates). */
  toDomain(entity: ExchangeRateEntity): Result.Result<ExchangeRate, string> {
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
