import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { Context } from '@ivy/android/content/Context';
import { type DataStore, type PreferencesKey, dataStoreOf } from '@ivy/androidx/datastore/preferences';
import { injectable } from '@ivy/di/Hilt';

/**
 * NOTE(port): `Preferences.Pair<T>` (`key to value`) -> a `[key, value]` tuple; the runtime has no `Preferences.Pair`.
 */
export type PreferencesPair<T> = readonly [PreferencesKey<T>, T];

/**
 * @deprecated legacy - use IvyWalletDataStore instead
 * @Singleton
 */
export class IvyDataStore {
  static readonly Tag = EffectContext.Service<IvyDataStore>('com.ivy.wallet.io.persistence.datastore.IvyDataStore');
  static readonly layer: Layer.Layer<IvyDataStore> = injectable(
    IvyDataStore.Tag,
    () => [Context] as const,
    (appContext) => new IvyDataStore(appContext),
  );

  constructor(
    // @ApplicationContext
    private readonly appContext: Context,
  ) {}

  /**
   * @deprecated legacy
   * Kotlin `private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "ivy_wallet")`
   */
  private dataStore(self: Context): DataStore {
    return dataStoreOf(self, 'ivy_wallet');
  }

  /** @deprecated legacy */
  insert<T>(pair: PreferencesPair<T>): Effect.Effect<void>;
  /** @deprecated legacy */
  insert<T>(key: PreferencesKey<T>, value: T): Effect.Effect<void>;
  insert<T>(pairOrKey: PreferencesPair<T> | PreferencesKey<T>, value?: T): Effect.Effect<void> {
    if (Array.isArray(pairOrKey)) {
      const [key, v] = pairOrKey as PreferencesPair<T>;
      return Effect.asVoid(
        this.dataStore(this.appContext).edit((it) => {
          it.set(key, v); // it.putAll(pair)
        }),
      );
    }
    const key = pairOrKey as PreferencesKey<T>;
    return Effect.asVoid(
      this.dataStore(this.appContext).edit((it) => {
        it.set(key, value as T);
      }),
    );
  }

  /** @deprecated legacy */
  remove<T>(key: PreferencesKey<T>): Effect.Effect<void> {
    return Effect.asVoid(
      this.dataStore(this.appContext).edit((it) => {
        it.remove(key);
      }),
    );
  }

  /** @deprecated legacy */
  get<T>(key: PreferencesKey<T>): Effect.Effect<T | null> {
    // `dataStore.data.map { it[key] }.firstOrNull()`
    return Effect.map(this.dataStore(this.appContext).first(), (it) => it.get(key));
  }
}
