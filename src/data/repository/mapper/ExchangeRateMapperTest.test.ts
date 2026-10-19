import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it } from 'vitest';
import { ExchangeRateEntity } from '@ivy/data/db/entity/ExchangeRateEntity';
import { ExchangeRate } from '@ivy/data/model/ExchangeRate';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { ExchangeRateMapper } from '@ivy/data/repository/mapper/ExchangeRateMapper';

describe('ExchangeRateMapperTest', () => {
  let mapper: ExchangeRateMapper;

  beforeEach(() => {
    mapper = new ExchangeRateMapper();
  });

  it('maps domain to entity', () => {
    // given
    const mapper = new ExchangeRateMapper();
    const exchangeRate = ExchangeRate({
      baseCurrency: AssetCode.unsafe('USD'),
      currency: AssetCode.unsafe('AAVE'),
      rate: PositiveDouble.unsafe(0.000943049049897979),
      manualOverride: false,
    });

    // when
    const result = mapper.toEntity(exchangeRate);

    // then
    expect(result).toEqual(
      ExchangeRateEntity.create({
        baseCurrency: 'USD',
        currency: 'AAVE',
        rate: 0.000943049049897979,
        manualOverride: false,
      }),
    );
  });

  it('maps entity to domain', () => {
    // given
    const exchangeRateEntity = ExchangeRateEntity.create({
      baseCurrency: 'USD',
      currency: 'AAVE',
      rate: 0.000943049049897979,
      manualOverride: false,
    });

    // when
    const result = mapper.toDomain(exchangeRateEntity);

    // then
    expect(Result.getOrNull(result)).toEqual(
      ExchangeRate({
        baseCurrency: AssetCode.unsafe('USD'),
        currency: AssetCode.unsafe('AAVE'),
        rate: PositiveDouble.unsafe(0.000943049049897979),
        manualOverride: false,
      }),
    );
  });
});
