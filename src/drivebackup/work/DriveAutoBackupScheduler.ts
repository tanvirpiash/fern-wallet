import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { Context } from '@ivy/android/content/Context';
import {
  BackoffPolicy,
  Constraints,
  defineUniqueWork,
  ExistingPeriodicWorkPolicy,
  NetworkType,
  PeriodicWorkRequestBuilder,
  WorkManager,
} from '@ivy/androidx/work';
import { injectable } from '@ivy/di/Hilt';
import { TimeUnit } from '@ivy/java/util';
import { DriveAutoBackupWorker } from './DriveAutoBackupWorker';

/**
 * NOTE(port): WorkManager → the `@ivy/androidx/work` runtime on `expo-background-task` (see its header for what
 * maps 1:1 and the gaps: `setRequiresBatteryNotLow` can't be checked, timing is best-effort). The unique work's
 * task is defined at the bottom of this file, so this module must be imported at app start (`index.ts`).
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
    const constraints = new Constraints.Builder()
      .setRequiredNetworkType(NetworkType.CONNECTED)
      .setRequiresBatteryNotLow(true)
      .build();

    const request = PeriodicWorkRequestBuilder(DriveAutoBackupWorker, 1, TimeUnit.DAYS)
      .setConstraints(constraints)
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, DriveAutoBackupScheduler.BACKOFF_MINUTES, TimeUnit.MINUTES)
      .build();

    WorkManager.getInstance(this.context).enqueueUniquePeriodicWork(
      DriveAutoBackupScheduler.WORK_NAME,
      ExistingPeriodicWorkPolicy.UPDATE,
      request,
    );
  }

  cancel(): void {
    WorkManager.getInstance(this.context).cancelUniqueWork(DriveAutoBackupScheduler.WORK_NAME);
  }

  /** @internal (Kotlin `private const val`, also used by the task definition below) */
  static readonly WORK_NAME = 'GOOGLE_DRIVE_AUTO_BACKUP_WORK';
  private static readonly BACKOFF_MINUTES = 30;
}

// NOTE(port): WorkManager's scheduler for this unique work (expo-task-manager needs the task at module scope).
// The worker class is read lazily: `DriveAutoBackupWorker` → `DriveBackupUseCase` → this module is an import cycle.
defineUniqueWork(DriveAutoBackupScheduler.WORK_NAME, () => DriveAutoBackupWorker);
