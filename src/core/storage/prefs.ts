/**
 * Key-value settings on `expo-sqlite/kv-store` (synchronous, persistent).
 *
 * Storage format (kept from earlier builds, so existing installs keep their settings): one kv-store item per key,
 * `prefs:<file>:<key>` → `{"t": type, "v": value}`; the type tag keeps ints, longs and floats apart. Items under the
 * names used up to v1.4.1 are moved once when this module loads (`storageKeyMove.ts`).
 *
 *   prefs.getBoolean(PrefKey.lockApp, false)     prefs.setBoolean(PrefKey.lockApp, true)
 *   const off = prefs.subscribe((key) => …)      // key = null after clear()
 */
import Storage from 'expo-sqlite/kv-store';
import { moveOldStorageKeys, PREFS_FILE } from './storageKeyMove';

export type PrefType = 'i' | 'l' | 'f' | 's' | 'b' | 'ss';
interface Stored {
  t: PrefType;
  v: unknown;
}

/** The app's settings keys (same names as the Kotlin app's SharedPreferences). */
export const PrefKey = {
  onboardingCompleted: 'onboarding_completed',
  lastSelectedAccountId: 'last_selected_account_id',
  lockApp: 'lock_app',
  startDateOfMonth: 'start_date_of_month',
  showNotifications: 'show_notifications',
  hideCurrentBalance: 'hide_current_balance',
  hideIncome: 'hide_income',
  transfersAsIncomeExpense: 'transfers_as_inc_exp',
  /** suffix: `<cardId>_cj_dismissed` */
  cardDismissedSuffix: '_cj_dismissed',
  categorySortOrder: 'categorySortOrder',
  dataBackupCompleted: 'data_backup_completed',
  /** Fern only: the app's time zone (IANA id, e.g. `Asia/Dhaka`); absent = follow the device (`@fern/core/time/clock`) */
  timeZone: 'time_zone',
  /** Fern only: the onboarding step of a fresh setup in progress (`OnboardingStep`), resumed after a restart */
  onboardingStep: 'onboarding_step',
  /** Fern only: the notification permission prompt was shown once (`requestNotificationPermission`) */
  notificationPermissionAsked: 'notification_permission_asked',
  /** Fern only: the folder the last export / backup was saved in (a SAF tree URI; the folder picker starts there) */
  lastExportFolder: 'last_export_folder',
} as const;

export class PrefTypeError extends Error {
  override readonly name = 'PrefTypeError';
}

export interface Prefs {
  readonly file: string;
  has(key: string): boolean;
  /** Every key with its value. */
  entries(): Map<string, unknown>;
  getString(key: string, fallback: string | null): string | null;
  getStringSet(key: string, fallback: Set<string> | null): Set<string> | null;
  getInt(key: string, fallback: number): number;
  getLong(key: string, fallback: number): number;
  getFloat(key: string, fallback: number): number;
  getBoolean(key: string, fallback: boolean): boolean;
  setString(key: string, value: string | null): void;
  setStringSet(key: string, value: Set<string> | null): void;
  setInt(key: string, value: number): void;
  setLong(key: string, value: number): void;
  setFloat(key: string, value: number): void;
  setBoolean(key: string, value: boolean): void;
  remove(key: string): void;
  clear(): void;
  /** Called with the changed key (`null` after `clear`). Returns the unsubscribe function. */
  subscribe(listener: (key: string | null) => void): () => void;
}

const files = new Map<string, Prefs>();

/** The settings stored under `file` (one instance per file). */
export function prefsFile(file: string): Prefs {
  let p = files.get(file);
  if (p == null) {
    p = createPrefs(file);
    files.set(file, p);
  }
  return p;
}

function createPrefs(file: string): Prefs {
  const prefix = `prefs:${file}:`;
  const listeners = new Set<(key: string | null) => void>();
  const emit = (key: string | null) => {
    for (const l of listeners) l(key);
  };

  const read = (key: string): Stored | null => {
    const raw = Storage.getItemSync(prefix + key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as Stored;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: Stored | null) => {
    if (value == null) Storage.removeItemSync(prefix + key);
    else Storage.setItemSync(prefix + key, JSON.stringify(value));
    emit(key);
  };
  const typed = <T>(key: string, t: PrefType, fallback: T): T => {
    const s = read(key);
    if (s == null) return fallback;
    if (s.t !== t) throw new PrefTypeError(`${key} is stored as '${s.t}', not '${t}'`);
    return s.v as T;
  };

  return {
    file,
    has: (key) => Storage.getItemSync(prefix + key) != null,
    entries: () => {
      const out = new Map<string, unknown>();
      for (const k of Storage.getAllKeysSync()) {
        if (k.startsWith(prefix)) out.set(k.slice(prefix.length), read(k.slice(prefix.length))?.v);
      }
      return out;
    },
    // a string stored with another type reads as the fallback (Android's getString doesn't throw for them either)
    getString: (key, fallback) => {
      const s = read(key);
      return s != null && s.t === 's' ? (s.v as string | null) : fallback;
    },
    getStringSet: (key, fallback) => {
      const s = read(key);
      return s != null && s.t === 'ss' ? new Set(s.v as string[]) : fallback;
    },
    getInt: (key, fallback) => typed(key, 'i', fallback),
    getLong: (key, fallback) => typed(key, 'l', fallback),
    getFloat: (key, fallback) => typed(key, 'f', fallback),
    getBoolean: (key, fallback) => typed(key, 'b', fallback),
    setString: (key, value) => write(key, value == null ? null : { t: 's', v: value }),
    setStringSet: (key, value) => write(key, value == null ? null : { t: 'ss', v: Array.from(value) }),
    setInt: (key, value) => write(key, { t: 'i', v: value | 0 }),
    setLong: (key, value) => write(key, { t: 'l', v: Math.trunc(value) }),
    setFloat: (key, value) => write(key, { t: 'f', v: Math.fround(value) }),
    setBoolean: (key, value) => write(key, { t: 'b', v: value }),
    remove: (key) => write(key, null),
    clear: () => {
      for (const k of Storage.getAllKeysSync()) if (k.startsWith(prefix)) Storage.removeItemSync(k);
      emit(null);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

moveOldStorageKeys();

/** The app's settings (`fern_wallet_prefs`). */
export const prefs: Prefs = prefsFile(PREFS_FILE);
