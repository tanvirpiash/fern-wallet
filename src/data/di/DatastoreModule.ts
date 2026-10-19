import { hiltModule, provides } from '@ivy/di/Hilt';
import { Context } from '@ivy/android/content/Context';
import { dataStore, IvyDataStore } from '../datastore/Datastore';

/** @Module @InstallIn(SingletonComponent::class) */
export const DatastoreModule = hiltModule({
  /** @Provides */
  provideDatastore: () =>
    provides(
      IvyDataStore,
      () => [Context] as const,
      (context) => dataStore(context),
    ),
});
