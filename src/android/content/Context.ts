/**
 * `android.content.Context` — the one application context. Injected as `Context` (Kotlin `@ApplicationContext`).
 *
 *   t('total', a, b)   -> t('total', a, b)
 *   t('x')                -> t('x')   (compose)
 *   context.filesDir / cacheDir               -> context.filesDir / context.cacheDir   (file:// URIs, expo-file-system)
 *   context.noBackupFilesDir                  -> context.noBackupFilesDir
 */
import * as EffectContext from 'effect/Context';
import * as Layer from 'effect/Layer';
import { Paths } from 'expo-file-system';
import { defaultDatabaseDirectory } from 'expo-sqlite';
import * as Application from 'expo-application';
import { isStringKey, t } from '@ivy/core/i18n';
import { SharedPreferences } from './SharedPreferences';

export type StringResId = string;

/** `Resources.getString(id, args)` → `t()` (`@ivy/core/i18n`; the app is English-only). */
export function getString(resId: StringResId, ...formatArgs: unknown[]): string {
  if (!isStringKey(resId)) throw new Error(`Resources.NotFoundException: String resource ID #${resId}`);
  return t(resId, ...formatArgs);
}

export class Context {
  static readonly MODE_PRIVATE = 0;

  /** Injected as `@ApplicationContext context: Context` */
  static readonly Tag = EffectContext.Service<Context>('android.content.Context');
  static readonly layer: Layer.Layer<Context> = Layer.sync(Context.Tag, () => appContext);

  getString(resId: StringResId, ...formatArgs: unknown[]): string {
    return getString(resId, ...formatArgs);
  }

  get resources(): { getString: typeof getString } {
    return { getString };
  }

  get applicationContext(): Context {
    return this;
  }

  get packageName(): string {
    return Application.applicationId ?? 'com.fernwallet.app';
  }

  /** `context.filesDir` (file:// URI string, no trailing slash) */
  get filesDir(): string {
    return Paths.document.uri.replace(/\/$/, '');
  }

  get cacheDir(): string {
    return Paths.cache.uri.replace(/\/$/, '');
  }

  /**
   * `context.noBackupFilesDir` (`/data/data/<pkg>/no_backup`, file:// URI string, no trailing slash): the sibling of
   * `filesDir`, excluded from Android Auto Backup.
   */
  get noBackupFilesDir(): string {
    return `${this.filesDir.replace(/\/files$/, '')}/no_backup`;
  }

  /** `context.getDatabasePath(name)` — Room's location: /data/data/<pkg>/databases/<name> */
  getDatabasePath(name: string): string {
    return `${this.databasesDir}/${name}`;
  }

  /**
   * Room's databases directory (`/data/data/<pkg>/databases`, sibling of filesDir) as a plain path, so the Expo
   * app opens the Kotlin app's DB in place. expo-sqlite's default is `<filesDir>/SQLite`.
   */
  get databasesDir(): string {
    return String(defaultDatabaseDirectory).replace(/\/files\/SQLite\/?$/, '/databases');
  }

  getSharedPreferences(name: string, _mode: number): SharedPreferences {
    return SharedPreferences.get(name);
  }
}

/** Singleton application context. */
export const appContext = new Context();
