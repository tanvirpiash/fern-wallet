import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import * as Stream from 'effect/Stream';
import { Context } from '@ivy/android/content/Context';
import { Timber } from '@ivy/android/util/Log';
import { booleanPreferencesKey } from '@ivy/androidx/datastore/preferences';
import { dataStore } from '@ivy/data/datastore/Datastore';
import { injectable } from '@ivy/di/Hilt';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { DisableGitHubAutoBackupMigration } from './impl/DisableGitHubAutoBackupMigration';
import type { Migration } from './Migration';

/**
 * NOTE(port): `dagger.Lazy<DisableGitHubAutoBackupMigration>` — layers are built lazily already, so the migration
 * is injected directly and `.get()` is dropped.
 */
export class MigrationsManager {
  static readonly Tag = EffectContext.Service<MigrationsManager>('com.ivy.wallet.migrations.MigrationsManager');
  static readonly layer: Layer.Layer<MigrationsManager> = injectable(
    MigrationsManager.Tag,
    () => [Context, DisableGitHubAutoBackupMigration] as const,
    (context, disableGitHubAutoBackupMigration) => new MigrationsManager(context, disableGitHubAutoBackupMigration),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
    private readonly disableGitHubAutoBackupMigration: DisableGitHubAutoBackupMigration,
  ) {}

  private _migrations: readonly Migration[] | null = null;

  /** `private val migrations by lazy { … }` */
  private get migrations(): readonly Migration[] {
    if (this._migrations == null) {
      this._migrations = [this.disableGitHubAutoBackupMigration];
    }
    return this._migrations;
  }

  executeMigrations(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* Effect.sleep('2000 millis'); // to not the make the app start slower

      const data = Option.getOrNull(yield* Stream.runHead(dataStore(this.context).data));

      for (const migration of this.migrations) {
        const key = booleanPreferencesKey(`migration_${migration.key}`);
        const isExecuted = data?.get(key) ?? false;
        if (!isExecuted) {
          Timber.i(`[MIGRATION] Executing '${migration.key}' migration...`);
          yield* tryCatch(migration.migrate(), (e) => {
            console.error(e); // e.printStackTrace()
          });

          // Mark the migration as executed
          yield* dataStore(this.context).edit((it) => {
            it.set(key, true);
          });
          Timber.i(`[MIGRATION] Finished '${migration.key}' migration.`);
        }
      }
    });
  }
}
