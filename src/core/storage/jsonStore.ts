/**
 * A small observable JSON object persisted as one `expo-sqlite/kv-store` item — used for the settings that the
 * Kotlin app kept in its Preferences DataStore (`DATA_STORE_KEY`: feature flags, legal acceptance, Drive backup
 * state). Same JSON as earlier builds; the item under its v1.4.1 name is moved once (`storageKeyMove.ts`).
 *
 *   const store = jsonStore('datastore:example')
 *   store.get('feature_x')          store.update({ feature_x: true })          store.subscribe(() => …)
 */
import Storage from 'expo-sqlite/kv-store';
import { DATA_STORE_KEY, moveOldStorageKeys } from './storageKeyMove';

export type JsonValues = Readonly<Record<string, unknown>>;

export interface JsonStore {
  /** The current values (a new object after every change; usable as a `useSyncExternalStore` snapshot). */
  snapshot(): JsonValues;
  get<T>(key: string): T | null;
  /** Sets the given keys (`undefined` removes a key) and saves. */
  update(changes: Readonly<Record<string, unknown>>): JsonValues;
  /** Replaces every value and saves. */
  replace(values: JsonValues): JsonValues;
  subscribe(listener: (values: JsonValues) => void): () => void;
}

const stores = new Map<string, JsonStore>();

export function jsonStore(storageKey: string): JsonStore {
  let s = stores.get(storageKey);
  if (s == null) {
    s = createJsonStore(storageKey);
    stores.set(storageKey, s);
  }
  return s;
}

function createJsonStore(storageKey: string): JsonStore {
  let values: JsonValues = load(storageKey);
  const listeners = new Set<(values: JsonValues) => void>();
  const save = (next: JsonValues): JsonValues => {
    values = next;
    Storage.setItemSync(storageKey, JSON.stringify(next));
    for (const l of listeners) l(next);
    return next;
  };
  return {
    snapshot: () => values,
    get: <T>(key: string) => (key in values ? (values[key] as T) : null),
    update: (changes) => {
      const next: Record<string, unknown> = { ...values };
      for (const [k, v] of Object.entries(changes)) {
        if (v === undefined) delete next[k];
        else next[k] = v;
      }
      return save(next);
    },
    replace: (next) => save({ ...next }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function load(storageKey: string): JsonValues {
  const raw = Storage.getItemSync(storageKey);
  if (raw == null) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed != null && typeof parsed === 'object' ? (parsed as JsonValues) : {};
  } catch {
    return {};
  }
}

/** The settings the Kotlin app kept in its Preferences DataStore. */
moveOldStorageKeys();
export const appDataStore: JsonStore = jsonStore(DATA_STORE_KEY);
