/**
 * androidx.datastore (Preferences) equivalent backed by expo-sqlite kv-store, exposed through Effect.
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
import Storage from 'expo-sqlite/kv-store';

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

  constructor(readonly name: string) {
    const raw = Storage.getItemSync(this.storageKey());
    let initial = new Map<string, unknown>();
    if (raw) {
      try {
        initial = new Map(Object.entries(JSON.parse(raw) as Record<string, unknown>));
      } catch {
        initial = new Map();
      }
    }
    this.ref = Effect.runSync(SubscriptionRef.make(new Preferences(initial)));
  }

  private storageKey(): string {
    return `datastore:${this.name}`;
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
      const next = new Preferences(new Map(mutable.values));
      Storage.setItemSync(this.storageKey(), JSON.stringify(Object.fromEntries(next.values)));
      yield* SubscriptionRef.set(this.ref, next);
      return next;
    });
  }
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
