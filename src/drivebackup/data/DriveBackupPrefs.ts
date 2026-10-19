import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Stream from 'effect/Stream';
import { Context } from '@ivy/android/content/Context';
import {
  booleanPreferencesKey,
  longPreferencesKey,
  stringPreferencesKey,
  type PreferencesKey,
} from '@ivy/androidx/datastore/preferences';
import { dataStore } from '@ivy/data/datastore/Datastore';
import { injectable } from '@ivy/di/Hilt';
import { Instant } from '@ivy/java/time';

export interface DriveBackupSettings {
  readonly connected: boolean;
  readonly accountEmail: string | null;
  readonly needsReconnect: boolean;
  readonly autoBackupEnabled: boolean;
  readonly lastBackupAt: Instant | null;
  readonly lastError: string | null;
}

export function DriveBackupSettings(p: DriveBackupSettings): DriveBackupSettings {
  return p;
}

export class DriveBackupPrefs {
  static readonly Tag = EffectContext.Service<DriveBackupPrefs>('com.ivy.drivebackup.data.DriveBackupPrefs');
  static readonly layer: Layer.Layer<DriveBackupPrefs> = injectable(
    DriveBackupPrefs.Tag,
    () => [Context] as const,
    (context) => new DriveBackupPrefs(context),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
  ) {}

  /**
   * NOTE(port): `val settings: Flow<…> = context.dataStore.data.map { … }` → a getter (a field initializer can't
   * read the constructor-injected `context` under Babel's class-field ordering). The stream is cold, so a fresh
   * instance per access behaves the same.
   */
  get settings(): Stream.Stream<DriveBackupSettings> {
    return Stream.map(dataStore(this.context).data, (prefs) => {
      const lastBackupEpochMs = prefs.get(Keys.LAST_BACKUP_EPOCH_MS);
      return DriveBackupSettings({
        connected: prefs.get(Keys.CONNECTED) ?? false,
        accountEmail: prefs.get(Keys.ACCOUNT_EMAIL),
        needsReconnect: prefs.get(Keys.NEEDS_RECONNECT) ?? false,
        autoBackupEnabled: prefs.get(Keys.AUTO_BACKUP_ENABLED) ?? false,
        lastBackupAt: lastBackupEpochMs != null ? Instant.ofEpochMilli(lastBackupEpochMs) : null,
        lastError: prefs.get(Keys.LAST_ERROR),
      });
    });
  }

  setConnected(accountEmail: string | null): Effect.Effect<void> {
    return Effect.asVoid(
      dataStore(this.context).edit((it) => {
        it.set(Keys.CONNECTED, true);
        it.set(Keys.NEEDS_RECONNECT, false);
        if (accountEmail != null) {
          it.set(Keys.ACCOUNT_EMAIL, accountEmail);
        }
      }),
    );
  }

  setNeedsReconnect(): Effect.Effect<void> {
    return Effect.asVoid(dataStore(this.context).edit((it) => it.set(Keys.NEEDS_RECONNECT, true)));
  }

  setAutoBackupEnabled(enabled: boolean): Effect.Effect<void> {
    return Effect.asVoid(dataStore(this.context).edit((it) => it.set(Keys.AUTO_BACKUP_ENABLED, enabled)));
  }

  setBackupSucceeded(at: Instant): Effect.Effect<void> {
    return Effect.asVoid(
      dataStore(this.context).edit((it) => {
        it.set(Keys.LAST_BACKUP_EPOCH_MS, at.toEpochMilli());
        it.remove(Keys.LAST_ERROR);
      }),
    );
  }

  setBackupFailed(error: string): Effect.Effect<void> {
    return Effect.asVoid(dataStore(this.context).edit((it) => it.set(Keys.LAST_ERROR, error)));
  }

  clear(): Effect.Effect<void> {
    return Effect.asVoid(
      dataStore(this.context).edit((prefs) => {
        Keys.all.forEach((it) => prefs.remove(it));
      }),
    );
  }
}

/** NOTE(port): `private object Keys` inside `DriveBackupPrefs` → module-private const. */
const Keys = (() => {
  const CONNECTED = booleanPreferencesKey('drive_backup_connected');
  const ACCOUNT_EMAIL = stringPreferencesKey('drive_backup_account_email');
  const NEEDS_RECONNECT = booleanPreferencesKey('drive_backup_needs_reconnect');
  const AUTO_BACKUP_ENABLED = booleanPreferencesKey('drive_backup_auto_enabled');
  const LAST_BACKUP_EPOCH_MS = longPreferencesKey('drive_backup_last_backup_epoch_ms');
  const LAST_ERROR = stringPreferencesKey('drive_backup_last_error');

  const all: readonly PreferencesKey<unknown>[] = [
    CONNECTED,
    ACCOUNT_EMAIL,
    NEEDS_RECONNECT,
    AUTO_BACKUP_ENABLED,
    LAST_BACKUP_EPOCH_MS,
    LAST_ERROR,
  ];

  return { CONNECTED, ACCOUNT_EMAIL, NEEDS_RECONNECT, AUTO_BACKUP_ENABLED, LAST_BACKUP_EPOCH_MS, LAST_ERROR, all };
})();
