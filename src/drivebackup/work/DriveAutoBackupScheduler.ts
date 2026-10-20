import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { cancelDriveAutoBackup, scheduleDriveAutoBackup } from '@ivy/features/drive-backup/background/autoBackupTask';

/**
 * Transitional adapter (iteration 9): the injected scheduler the Drive backup use case calls, over the Expo-native
 * `expo-background-task` task (`src/features/drive-backup/background/autoBackupTask.ts`).
 */
export class DriveAutoBackupScheduler {
  static readonly Tag = EffectContext.Service<DriveAutoBackupScheduler>(
    'com.ivy.drivebackup.work.DriveAutoBackupScheduler',
  );
  static readonly layer: Layer.Layer<DriveAutoBackupScheduler> = injectable(
    DriveAutoBackupScheduler.Tag,
    () => [] as const,
    () => new DriveAutoBackupScheduler(),
  );

  schedule(): void {
    scheduleDriveAutoBackup().catch((e: unknown) => console.warn('[drive] scheduling auto-backup failed', e));
  }

  cancel(): void {
    cancelDriveAutoBackup().catch((e: unknown) => console.warn('[drive] cancelling auto-backup failed', e));
  }
}
