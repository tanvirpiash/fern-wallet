import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Context } from '@ivy/android/content/Context';
import { dataStore } from '@ivy/data/datastore/Datastore';
import { DatastoreKeys } from '@ivy/data/datastore/DatastoreKeys';
import { injectable } from '@ivy/di/Hilt';
import type { Migration } from '../Migration';

export class DisableGitHubAutoBackupMigration implements Migration {
  static readonly Tag = EffectContext.Service<DisableGitHubAutoBackupMigration>(
    'com.ivy.wallet.migrations.impl.DisableGitHubAutoBackupMigration',
  );
  static readonly layer: Layer.Layer<DisableGitHubAutoBackupMigration> = injectable(
    DisableGitHubAutoBackupMigration.Tag,
    () => [Context] as const,
    (context) => new DisableGitHubAutoBackupMigration(context),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
  ) {}

  get key(): string {
    return 'disable_github_auto_backups';
  }

  migrate(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // Cancel the GitHub worker
      // NOTE(port): `WorkManager.cancelUniqueWork(…)` -> unregister the expo-background-task with that name (if any;
      // the Expo app never registered it, so this is normally a no-op).
      yield* Effect.promise(() =>
        TaskManager.isTaskRegisteredAsync('GITHUB_AUTO_BACKUP_WORK')
          .then((registered) =>
            registered ? BackgroundTask.unregisterTaskAsync('GITHUB_AUTO_BACKUP_WORK') : undefined,
          )
          .catch(() => undefined),
      );

      yield* dataStore(this.context).edit((it) => {
        it.remove(DatastoreKeys.GITHUB_PAT);
        it.remove(DatastoreKeys.GITHUB_REPO);
        it.remove(DatastoreKeys.GITHUB_OWNER);
        it.remove(DatastoreKeys.GITHUB_LAST_BACKUP_EPOCH_SEC);
      });
    });
  }
}
