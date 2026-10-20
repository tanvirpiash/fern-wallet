/**
 * Transitional adapter (iteration 9): the Kotlin-shaped `SharedPreferences` API over `@ivy/core/storage/prefs`
 * (same kv-store keys and format). Goes away when its callers use `prefs` directly.
 */
import { prefsFile, type Prefs } from '@ivy/core/storage/prefs';

type Change = { kind: 'set'; apply: (p: Prefs) => void } | { kind: 'remove' };

export class SharedPreferences {
  private static readonly instances = new Map<string, SharedPreferences>();

  static get(name: string): SharedPreferences {
    let p = SharedPreferences.instances.get(name);
    if (!p) {
      p = new SharedPreferences(prefsFile(name));
      SharedPreferences.instances.set(name, p);
    }
    return p;
  }

  private readonly listeners = new Map<(prefs: SharedPreferences, key: string | null) => void, () => void>();

  private constructor(readonly prefs: Prefs) {}

  contains(key: string): boolean {
    return this.prefs.has(key);
  }

  get all(): Map<string, unknown> {
    return this.prefs.entries();
  }

  getString(key: string, defValue: string | null): string | null {
    return this.prefs.getString(key, defValue);
  }

  getStringSet(key: string, defValue: Set<string> | null): Set<string> | null {
    return this.prefs.getStringSet(key, defValue);
  }

  getInt(key: string, defValue: number): number {
    return this.prefs.getInt(key, defValue);
  }

  getLong(key: string, defValue: number): number {
    return this.prefs.getLong(key, defValue);
  }

  getFloat(key: string, defValue: number): number {
    return this.prefs.getFloat(key, defValue);
  }

  getBoolean(key: string, defValue: boolean): boolean {
    return this.prefs.getBoolean(key, defValue);
  }

  edit(): SharedPreferencesEditor {
    return new SharedPreferencesEditor(this.prefs);
  }

  registerOnSharedPreferenceChangeListener(l: (prefs: SharedPreferences, key: string | null) => void): void {
    if (!this.listeners.has(l))
      this.listeners.set(
        l,
        this.prefs.subscribe((key) => l(this, key)),
      );
  }

  unregisterOnSharedPreferenceChangeListener(l: (prefs: SharedPreferences, key: string | null) => void): void {
    this.listeners.get(l)?.();
    this.listeners.delete(l);
  }
}

export class SharedPreferencesEditor {
  private readonly changes = new Map<string, Change>();
  private clearAll = false;

  constructor(private readonly prefs: Prefs) {}

  private set(key: string, apply: (p: Prefs) => void): this {
    this.changes.set(key, { kind: 'set', apply });
    return this;
  }

  putString(key: string, value: string | null): this {
    return this.set(key, (p) => p.setString(key, value));
  }

  putStringSet(key: string, value: Set<string> | null): this {
    return this.set(key, (p) => p.setStringSet(key, value));
  }

  putInt(key: string, value: number): this {
    return this.set(key, (p) => p.setInt(key, value));
  }

  putLong(key: string, value: number): this {
    return this.set(key, (p) => p.setLong(key, value));
  }

  putFloat(key: string, value: number): this {
    return this.set(key, (p) => p.setFloat(key, value));
  }

  putBoolean(key: string, value: boolean): this {
    return this.set(key, (p) => p.setBoolean(key, value));
  }

  remove(key: string): this {
    this.changes.set(key, { kind: 'remove' });
    return this;
  }

  clear(): this {
    this.clearAll = true;
    return this;
  }

  apply(): void {
    if (this.clearAll) this.prefs.clear();
    for (const [key, change] of this.changes) {
      if (change.kind === 'remove') this.prefs.remove(key);
      else change.apply(this.prefs);
    }
  }

  commit(): boolean {
    this.apply();
    return true;
  }
}
