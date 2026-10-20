/**
 * Transitional adapter (iteration 9): androidx.datastore (Preferences) API over `@ivy/core/storage/jsonStore`
 * (same kv-store key and JSON), exposed through Effect. Goes away when its callers use the store directly.
 *
 *   val KEY = booleanPreferencesKey("x")             -> const KEY = booleanPreferencesKey('x')
 *   dataStore.data.map { it[KEY] ?: false }           -> dataStore.data.pipe(Stream.map((p) => p.get(KEY) ?? false))
 *   dataStore.data.first()[KEY]                       -> (yield* dataStore.first()).get(KEY)
 *   dataStore.edit { it[KEY] = true }                 -> yield* dataStore.edit((p) => p.set(KEY, true))
 *   context.dataStore                                 -> dataStoreOf(context, 'ivy_wallet_datastore_v1')
 */
import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { jsonStore, type JsonStore, type JsonValues } from '@ivy/core/storage/jsonStore';

// oxlint-disable-next-line no-unused-vars -- phantom type parameter (Kotlin `Preferences.Key<T>`), carries the value type
export class PreferencesKey<T> {
  constructor(
    readonly name: string,
    readonly type: 'boolean' | 'string' | 'int' | 'long' | 'float' | 'double' | 'stringSet',
  ) {}

  toString(): string {
    return this.name;
  }
}

export const booleanPreferencesKey = (name: string) => new PreferencesKey<boolean>(name, 'boolean');
export const stringPreferencesKey = (name: string) => new PreferencesKey<string>(name, 'string');
export const intPreferencesKey = (name: string) => new PreferencesKey<number>(name, 'int');
export const longPreferencesKey = (name: string) => new PreferencesKey<number>(name, 'long');
export const floatPreferencesKey = (name: string) => new PreferencesKey<number>(name, 'float');
export const doublePreferencesKey = (name: string) => new PreferencesKey<number>(name, 'double');
export const stringSetPreferencesKey = (name: string) => new PreferencesKey<string[]>(name, 'stringSet');

/** Immutable snapshot (`Preferences`). */
export class Preferences {
  constructor(readonly values: ReadonlyMap<string, unknown>) {}

  /** `prefs[key]` */
  get<T>(key: PreferencesKey<T>): T | null {
    return this.values.has(key.name) ? (this.values.get(key.name) as T) : null;
  }

  contains<T>(key: PreferencesKey<T>): boolean {
    return this.values.has(key.name);
  }

  asMap(): ReadonlyMap<string, unknown> {
    return this.values;
  }

  toMutablePreferences(): MutablePreferences {
    return new MutablePreferences(new Map(this.values));
  }
}

export class MutablePreferences extends Preferences {
  constructor(private readonly map: Map<string, unknown>) {
    super(map);
  }

  /** `prefs[key] = value` */
  set<T>(key: PreferencesKey<T>, value: T): void {
    this.map.set(key.name, value);
  }

  remove<T>(key: PreferencesKey<T>): void {
    this.map.delete(key.name);
  }

  clear(): void {
    this.map.clear();
  }
}

export class DataStore {
  private readonly ref: SubscriptionRef.SubscriptionRef<Preferences>;
  private readonly store: JsonStore;

  constructor(readonly name: string) {
    this.store = jsonStore(`datastore:${name}`);
    this.ref = Effect.runSync(SubscriptionRef.make(toPreferences(this.store.snapshot())));
    // writes through `@ivy/core/storage/jsonStore` (new code) reach the Kotlin-shaped readers too
    this.store.subscribe((values) => Effect.runSync(SubscriptionRef.set(this.ref, toPreferences(values))));
  }

  /** `dataStore.data` — current value followed by every update. */
  get data(): Stream.Stream<Preferences> {
    return SubscriptionRef.changes(this.ref);
  }

  /** `dataStore.data.first()` */
  first(): Effect.Effect<Preferences> {
    return SubscriptionRef.get(this.ref);
  }

  /** `dataStore.edit { prefs -> … }` */
  edit(transform: (prefs: MutablePreferences) => void | Effect.Effect<void>): Effect.Effect<Preferences> {
    return Effect.gen({ self: this }, function* () {
      const current = yield* SubscriptionRef.get(this.ref);
      const mutable = current.toMutablePreferences();
      const r = transform(mutable);
      if (Effect.isEffect(r)) yield* r;
      this.store.replace(Object.fromEntries(mutable.values));
      return yield* SubscriptionRef.get(this.ref);
    });
  }
}

function toPreferences(values: JsonValues): Preferences {
  return new Preferences(new Map(Object.entries(values)));
}

const stores = new Map<string, DataStore>();

/** `val Context.dataStore by preferencesDataStore(name)` */
export function dataStoreOf(_context: unknown, name: string): DataStore {
  let s = stores.get(name);
  if (!s) {
    s = new DataStore(name);
    stores.set(name, s);
  }
  return s;
}
