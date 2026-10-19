import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { booleanPreferencesKey } from '@ivy/androidx/datastore/preferences';
import { IvyDataStore } from '../datastore/Datastore';

export class LocalLegalDataSource {
  static readonly Tag = Context.Service<LocalLegalDataSource>('com.ivy.data.datasource.LocalLegalDataSource');
  static readonly layer: Layer.Layer<LocalLegalDataSource> = injectable(
    LocalLegalDataSource.Tag,
    () => [IvyDataStore] as const,
    (dataStore) => new LocalLegalDataSource(dataStore),
  );

  constructor(private readonly dataStore: IvyDataStore) {}

  getIsDisclaimerAccepted(): Effect.Effect<boolean | null> {
    // `dataStore.data.map { it[DisclaimerAcceptedKey] }.firstOrNull()`
    return Effect.map(this.dataStore.first(), (it) => it.get(LocalLegalDataSource.DisclaimerAcceptedKey));
  }

  setDisclaimerAccepted(accepted: boolean): Effect.Effect<void> {
    return Effect.asVoid(
      this.dataStore.edit((it) => {
        it.set(LocalLegalDataSource.DisclaimerAcceptedKey, accepted);
      }),
    );
  }

  private static readonly DisclaimerAcceptedKey = booleanPreferencesKey('disclaimer_accepted');
}
