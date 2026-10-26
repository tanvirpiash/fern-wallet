/**
 * Daily Google Drive auto-backup as an `expo-background-task` task (Kotlin `DriveAutoBackupWorker` on WorkManager).
 * Android runs it about once a day when the device has network (expo-background-task's only worker constraint; it
 * can't wait for "battery not low"). A failed run isn't retried: expo-background-task ignores the result, so the next
 * try is the next daily run. The task must be defined at module scope on every start (headless too): `index.ts`
 * imports this module.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

/** Same name as earlier builds, so an existing registration keeps running. */
export const DRIVE_AUTO_BACKUP_TASK = 'GOOGLE_DRIVE_AUTO_BACKUP_WORK';
const ONE_DAY_MINUTES = 24 * 60;

TaskManager.defineTask(DRIVE_AUTO_BACKUP_TASK, async () => {
  try {
    // dynamic import: the backup code pulls in the whole app (and imports this module)
    const { runDriveAutoBackup } = await import('./runDriveAutoBackup');
    return (await runDriveAutoBackup())
      ? BackgroundTask.BackgroundTaskResult.Success
      : BackgroundTask.BackgroundTaskResult.Failed;
  } catch (e) {
    console.warn('[drive] auto-backup failed', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function scheduleDriveAutoBackup(): Promise<void> {
  await BackgroundTask.registerTaskAsync(DRIVE_AUTO_BACKUP_TASK, { minimumInterval: ONE_DAY_MINUTES });
}

export async function cancelDriveAutoBackup(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(DRIVE_AUTO_BACKUP_TASK)) {
    await BackgroundTask.unregisterTaskAsync(DRIVE_AUTO_BACKUP_TASK);
  }
}
