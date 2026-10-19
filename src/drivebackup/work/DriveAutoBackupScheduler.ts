import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as BackgroundTask from 'expo-background-task';
import { Context } from '@ivy/android/content/Context';
import { injectable } from '@ivy/di/Hilt';

/**
 * NOTE(port): WorkManager → `expo-background-task` (the task itself is defined in `DriveAutoBackupWorker.ts`,
 * which must be imported at app start). Differences: the OS schedules background tasks with a *minimum* interval
 * only; `Constraints` (network connected, battery not low) and the exponential backoff criteria can't be
 * expressed, so they're dropped. `ExistingPeriodicWorkPolicy.UPDATE` → registering again updates the interval.
 */
export class DriveAutoBackupScheduler {
  static readonly Tag = EffectContext.Service<DriveAutoBackupScheduler>(
    'com.ivy.drivebackup.work.DriveAutoBackupScheduler',
  );
  static readonly layer: Layer.Layer<DriveAutoBackupScheduler> = injectable(
    DriveAutoBackupScheduler.Tag,
    () => [Context] as const,
    (context) => new DriveAutoBackupScheduler(context),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
  ) {}

  schedule(): void {
    // Constraints.Builder()
    //     .setRequiredNetworkType(NetworkType.CONNECTED)
    //     .setRequiresBatteryNotLow(true)
    // NOTE(port): not supported by expo-background-task (see class note).

    // PeriodicWorkRequestBuilder<DriveAutoBackupWorker>(1, TimeUnit.DAYS)
    //     .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, BACKOFF_MINUTES, TimeUnit.MINUTES)
    const minimumIntervalMinutes = 24 * 60;
    void DriveAutoBackupScheduler.BACKOFF_MINUTES;

    // WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK_NAME, ExistingPeriodicWorkPolicy.UPDATE, request)
    BackgroundTask.registerTaskAsync(DriveAutoBackupScheduler.WORK_NAME, {
      minimumInterval: minimumIntervalMinutes,
    }).catch((e: unknown) => console.error(e));
  }

  cancel(): void {
    // WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME)
    BackgroundTask.unregisterTaskAsync(DriveAutoBackupScheduler.WORK_NAME).catch(() => undefined);
  }

  /** @internal (Kotlin `private const val`, shared with the task definition in `DriveAutoBackupWorker.ts`) */
  static readonly WORK_NAME = 'GOOGLE_DRIVE_AUTO_BACKUP_WORK';
  private static readonly BACKOFF_MINUTES = 30;
}
