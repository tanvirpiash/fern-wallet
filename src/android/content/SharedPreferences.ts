/**
 * `android.content.SharedPreferences` backed by `expo-sqlite/kv-store` (synchronous, persistent).
 * Values are stored as JSON with their Java type, so `getInt` vs `getFloat` behave like Android.
 */
import Storage from 'expo-sqlite/kv-store';

type Stored = { t: 'i' | 'l' | 'f' | 's' | 'b' | 'ss'; v: unknown };

export class SharedPreferences {
  private static readonly instances = new Map<string, SharedPreferences>();

  static get(name: string): SharedPreferences {
    let p = SharedPreferences.instances.get(name);
    if (!p) {
      p = new SharedPreferences(name);
      SharedPreferences.instances.set(name, p);
    }
    return p;
  }

  private readonly listeners = new Set<(prefs: SharedPreferences, key: string | null) => void>();

  private constructor(private readonly name: string) {}

  private k(key: string): string {
    return `prefs:${this.name}:${key}`;
  }

  private read(key: string): Stored | null {
    const raw = Storage.getItemSync(this.k(key));
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as Stored;
    } catch {
      return null;
    }
  }

  contains(key: string): boolean {
    return Storage.getItemSync(this.k(key)) != null;
  }

  get all(): Map<string, unknown> {
    const prefix = this.k('');
    const out = new Map<string, unknown>();
    for (const key of Storage.getAllKeysSync()) {
      if (key.startsWith(prefix)) out.set(key.slice(prefix.length), this.read(key.slice(prefix.length))?.v);
    }
    return out;
  }

  getString(key: string, defValue: string | null): string | null {
    const s = this.read(key);
    return s && s.t === 's' ? (s.v as string | null) : defValue;
  }

  getStringSet(key: string, defValue: Set<string> | null): Set<string> | null {
    const s = this.read(key);
    return s && s.t === 'ss' ? new Set(s.v as string[]) : defValue;
  }

  getInt(key: string, defValue: number): number {
    const s = this.read(key);
    if (s && s.t !== 'i') throw new Error(`ClassCastException: ${key} is not an Int`);
    return s ? (s.v as number) : defValue;
  }

  getLong(key: string, defValue: number): number {
    const s = this.read(key);
    if (s && s.t !== 'l') throw new Error(`ClassCastException: ${key} is not a Long`);
    return s ? (s.v as number) : defValue;
  }

  getFloat(key: string, defValue: number): number {
    const s = this.read(key);
    if (s && s.t !== 'f') throw new Error(`ClassCastException: ${key} is not a Float`);
    return s ? (s.v as number) : defValue;
  }

  getBoolean(key: string, defValue: boolean): boolean {
    const s = this.read(key);
    if (s && s.t !== 'b') throw new Error(`ClassCastException: ${key} is not a Boolean`);
    return s ? (s.v as boolean) : defValue;
  }

  edit(): SharedPreferencesEditor {
    return new SharedPreferencesEditor(this);
  }

  registerOnSharedPreferenceChangeListener(l: (prefs: SharedPreferences, key: string | null) => void): void {
    this.listeners.add(l);
  }

  unregisterOnSharedPreferenceChangeListener(l: (prefs: SharedPreferences, key: string | null) => void): void {
    this.listeners.delete(l);
  }

  /** @internal */
  commitChanges(changes: Map<string, Stored | null>, clear: boolean): void {
    if (clear) {
      const prefix = this.k('');
      for (const key of Storage.getAllKeysSync()) if (key.startsWith(prefix)) Storage.removeItemSync(key);
      this.listeners.forEach((l) => l(this, null));
    }
    for (const [key, value] of changes) {
      if (value == null) Storage.removeItemSync(this.k(key));
      else Storage.setItemSync(this.k(key), JSON.stringify(value));
      this.listeners.forEach((l) => l(this, key));
    }
  }
}

export class SharedPreferencesEditor {
  private readonly changes = new Map<string, Stored | null>();
  private clearAll = false;

  constructor(private readonly prefs: SharedPreferences) {}

  putString(key: string, value: string | null): this {
    this.changes.set(key, value == null ? null : { t: 's', v: value });
    return this;
  }

  putStringSet(key: string, value: Set<string> | null): this {
    this.changes.set(key, value == null ? null : { t: 'ss', v: Array.from(value) });
    return this;
  }

  putInt(key: string, value: number): this {
    this.changes.set(key, { t: 'i', v: value | 0 });
    return this;
  }

  putLong(key: string, value: number): this {
    this.changes.set(key, { t: 'l', v: Math.trunc(value) });
    return this;
  }

  putFloat(key: string, value: number): this {
    this.changes.set(key, { t: 'f', v: Math.fround(value) });
    return this;
  }

  putBoolean(key: string, value: boolean): this {
    this.changes.set(key, { t: 'b', v: value });
    return this;
  }

  remove(key: string): this {
    this.changes.set(key, null);
    return this;
  }

  clear(): this {
    this.clearAll = true;
    return this;
  }

  apply(): void {
    this.prefs.commitChanges(this.changes, this.clearAll);
  }

  commit(): boolean {
    this.apply();
    return true;
  }
}
