import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { Context } from '@ivy/android/content/Context';
import type { SharedPreferences } from '@ivy/android/content/SharedPreferences';
import { injectable } from '@ivy/di/Hilt';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';
import { toFloat } from '@ivy/kotlin/math';

/** @deprecated Use IvyWalletDataStore instead. */
export class SharedPrefs {
  static readonly Tag = EffectContext.Service<SharedPrefs>('com.ivy.base.legacy.SharedPrefs');
  static readonly layer: Layer.Layer<SharedPrefs> = injectable(
    SharedPrefs.Tag,
    () => [Context] as const,
    (appContext) => new SharedPrefs(appContext),
  );

  // companion object
  private static readonly PREFS_FILENAME = 'ivy_wallet_prefs';

  static readonly ONBOARDING_COMPLETED = 'onboarding_completed';

  // -------------------------------------- UX ------------------------------------------------
  static readonly LAST_SELECTED_ACCOUNT_ID = 'last_selected_account_id';
  // -------------------------------------- UX ------------------------------------------------

  // ----------------------------- App Settings -----------------------------------------------
  static readonly APP_LOCK_ENABLED = 'lock_app';
  static readonly START_DATE_OF_MONTH = 'start_date_of_month';
  static readonly SHOW_NOTIFICATIONS = 'show_notifications';
  static readonly HIDE_CURRENT_BALANCE = 'hide_current_balance';
  static readonly HIDE_INCOME = 'hide_income';
  static readonly TRANSFERS_AS_INCOME_EXPENSE = 'transfers_as_inc_exp';
  // ----------------------------- App Settings -----------------------------------------------

  // -------------------------------- Customer Journey ----------------------------------------
  static readonly _CARD_DISMISSED = '_cj_dismissed';
  // -------------------------------- Customer Journey ----------------------------------------

  // ----------------------------- Others -----------------------------------------------
  static readonly CATEGORY_SORT_ORDER = 'categorySortOrder';
  static readonly DATA_BACKUP_COMPLETED = 'data_backup_completed';

  private readonly preferences: SharedPreferences;

  constructor(appContext: Context) {
    this.preferences = appContext.getSharedPreferences(SharedPrefs.PREFS_FILENAME, Context.MODE_PRIVATE);
  }

  has(key: string): boolean {
    return this.preferences.contains(key);
  }

  get all(): ReadonlyMap<string, unknown> {
    return this.preferences.all;
  }

  putInt(key: string, value: number): void {
    const editor = this.preferences.edit();
    editor.putInt(key, value);
    editor.apply();
  }

  putFloat(key: string, value: number): void {
    const editor = this.preferences.edit();
    editor.putFloat(key, value);
    editor.apply();
  }

  putDouble(key: string, value: number): void {
    const editor = this.preferences.edit();
    editor.putFloat(key, toFloat(value));
    editor.apply();
  }

  putLong(key: string, value: number): void {
    const editor = this.preferences.edit();
    editor.putLong(key, value);
    editor.apply();
  }

  putString(key: string, value: string | null): void {
    const editor = this.preferences.edit();
    editor.putString(key, value);
    editor.apply();
  }

  putBoolean(key: string, value: boolean): void {
    const editor = this.preferences.edit();
    editor.putBoolean(key, value);
    editor.apply();
  }

  getLong(key: string, defValue: number): number {
    return this.preferences.getLong(key, defValue);
  }

  getInt(key: string, defValue: number): number {
    return this.preferences.getInt(key, defValue);
  }

  getFloat(key: string, defValue: number): number {
    return this.preferences.getFloat(key, defValue);
  }

  getBoolean(key: string, defValue: boolean): boolean {
    return this.preferences.getBoolean(key, defValue);
  }

  getString(key: string): string;
  getString(key: string, defValue: string | null): string | null;
  getString(key: string, ...rest: [] | [defValue: string | null]): string | null {
    if (rest.length === 0) {
      const value = this.preferences.getString(key, null);
      if (value == null) throw new IllegalStateException(`SharePrefs key '${key}' cannot be null`);
      return value;
    }
    return this.preferences.getString(key, rest[0]);
  }

  remove(key: string): void {
    this.preferences.edit().remove(key).apply();
  }

  removeAll(): void {
    this.preferences.edit().clear().apply();
  }
}
