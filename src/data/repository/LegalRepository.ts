import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { LocalLegalDataSource } from '../datasource/LocalLegalDataSource';

export class LegalRepository {
  static readonly Tag = Context.Service<LegalRepository>('com.ivy.data.repository.LegalRepository');
  static readonly layer: Layer.Layer<LegalRepository> = injectable(
    LegalRepository.Tag,
    () => [LocalLegalDataSource, DispatchersProvider] as const,
    (localLegalDataSource, dispatchers) => new LegalRepository(localLegalDataSource, dispatchers),
  );

  constructor(
    private readonly localLegalDataSource: LocalLegalDataSource,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  isDisclaimerAccepted(): Effect.Effect<boolean> {
    return Effect.map(this.localLegalDataSource.getIsDisclaimerAccepted(), (it) => it ?? false);
  }

  setDisclaimerAccepted(accepted: boolean): Effect.Effect<void> {
    return this.localLegalDataSource.setDisclaimerAccepted(accepted);
  }
}
