import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import { AssetCode } from '../model/primitive/AssetCode';

/**
 * @Singleton
 *
 * NOTE(port): domain pass D2a — thin adapter for the legacy Acts/Logic over `@ivy/features/settings/logic/currency`
 * (goes with D2b/D3). `setBaseBaseCurrency` (never called) is gone.
 */
export class CurrencyRepository {
  static readonly Tag = Context.Service<CurrencyRepository>('com.ivy.data.repository.CurrencyRepository');
  static readonly layer: Layer.Layer<CurrencyRepository> = injectable(
    CurrencyRepository.Tag,
    () => [] as const,
    () => new CurrencyRepository(),
  );

  getBaseCurrency(): Effect.Effect<AssetCode> {
    return Effect.map(
      Effect.promise(() => getBaseCurrency()),
      (code) => AssetCode.unsafe(code),
    );
  }
}
