/**
 * One-time move of the settings from the item names the app used up to v1.4.1 to the Fern names: every
 * `prefs:<file>:<key>` item of the settings file and the data-store item. `prefs` and `appDataStore` call it when
 * their module loads, before anything reads a setting (it is synchronous and cheap once nothing is left to move).
 * Copies every item, then deletes the old ones. While an old item exists the app hasn't written its new one yet (the
 * move runs before anything else), so a move interrupted halfway simply copies again on the next start.
 */
import Storage from 'expo-sqlite/kv-store';

/** The settings file (`prefs:<file>:<key>` items). */
export const PREFS_FILE = 'fern_wallet_prefs';
/** The data-store item (feature flags, legal acceptance, Drive backup state). */
export const DATA_STORE_KEY = 'datastore:fern_wallet_datastore_v1';

/** old item name prefix → new prefix */
const MOVES: readonly (readonly [string, string])[] = [
  ['prefs:ivy_wallet_prefs:', `prefs:${PREFS_FILE}:`],
  ['datastore:ivy_wallet_datastore_v1', DATA_STORE_KEY],
];

export function moveOldStorageKeys(): void {
  const keys = Storage.getAllKeysSync();
  for (const [from, to] of MOVES) {
    const old = keys.filter((k) => (from.endsWith(':') ? k.startsWith(from) : k === from));
    for (const key of old) {
      const value = Storage.getItemSync(key);
      if (value != null) Storage.setItemSync(to + key.slice(from.length), value);
    }
    for (const key of old) Storage.removeItemSync(key);
  }
}
