import { binding, type Injectable } from '@ivy/di/Hilt';
import type { Context } from '@ivy/android/content/Context';
import { dataStoreOf, type DataStore } from '@ivy/androidx/datastore/preferences';
import { LocalContext } from '@ivy/compose/platform';
import { DatastoreModule } from '../di/DatastoreModule';

/** typealias IvyDataStore = DataStore<Preferences> */
export type IvyDataStore = DataStore;

/**
 * NOTE(port): the injectable key for `DataStore<Preferences>` (Hilt `DatastoreModule.provideDatastore`).
 * Inject it by listing `IvyDataStore` in the deps.
 */
export const IvyDataStore: Injectable<IvyDataStore> = binding<IvyDataStore>(
  'androidx.datastore.core.DataStore<androidx.datastore.preferences.core.Preferences>',
  () => DatastoreModule.provideDatastore,
);

/** `val Context.dataStore: IvyDataStore by preferencesDataStore(name = "ivy_wallet_datastore_v1")` */
export function dataStore(self: Context): IvyDataStore {
  return dataStoreOf(self, 'ivy_wallet_datastore_v1');
}

/** @Composable fun datastore(): IvyDataStore */
export function datastore(): IvyDataStore {
  return dataStore(LocalContext.current);
}
