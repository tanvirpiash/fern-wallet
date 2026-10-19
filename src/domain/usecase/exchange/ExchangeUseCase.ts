import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { injectable } from '@ivy/di/Hilt';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { PositiveValue, Value } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { NonZeroDouble } from '@ivy/data/model/primitive/NonZeroDouble';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class ExchangeUseCase {
  static readonly Tag = Context.Service<ExchangeUseCase>('com.ivy.domain.usecase.exchange.ExchangeUseCase');
  static readonly layer: Layer.Layer<ExchangeUseCase> = injectable(
    ExchangeUseCase.Tag,
    () => [ExchangeRatesRepository] as const,
    (exchangeRatesRepository) => new ExchangeUseCase(exchangeRatesRepository),
  );

  constructor(private readonly exchangeRatesRepository: ExchangeRatesRepository) {}

  /**
   * Converts a [value] from one currency [to] another.
   *
   * @return some value if the conversion was successful or [arrow.core.None]
   */
  convert(value: PositiveValue, to: AssetCode): Effect.Effect<Option.Option<PositiveValue>>;

  /**
   * @return none exchanged value for empty [values] or if the
   * exchange fails for all [AssetCode]
   */
  convert(values: ReadonlyMap<AssetCode, NonZeroDouble>, to: AssetCode): Effect.Effect<ExchangeResult>;

  /**
   * Converts a [value] from one currency [to] another.
   *
   * @return some value if the conversion was successful or [arrow.core.None]
   */
  convert(value: Value, to: AssetCode): Effect.Effect<Option.Option<Value>>;

  convert(
    value: PositiveValue | ReadonlyMap<AssetCode, NonZeroDouble> | Value,
    to: AssetCode,
  ): Effect.Effect<Option.Option<PositiveValue>> | Effect.Effect<ExchangeResult> | Effect.Effect<Option.Option<Value>> {
    void value;
    void to;
    // NOTE(port): every overload is `TODO("Not implemented")`
    return Effect.sync(() => TODO('Not implemented'));
  }
}

export interface ExchangeResult {
  /**
   * Some value that was exchanged successfully.
   * Or [arrow.core.None] if there were errors or an empty map was exchanged.
   */
  readonly exchanged: Option.Option<Value>;
  /**
   * Assets for which the exchange has failed.
   */
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangeResult(p: ExchangeResult): ExchangeResult {
  return p;
}
