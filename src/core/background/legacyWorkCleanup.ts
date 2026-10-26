/**
 * One-time cleanup of the WorkManager emulation that builds before iteration 9 ran on expo-background-task: its
 * reminder tasks and scheduler anchor may still be registered natively, plus its bookkeeping prefs. The reminder is
 * scheduled notifications now (`src/features/reminder`), Drive auto-backup keeps its task name.
 * The legacy tasks are defined as no-ops at module scope so a pending run doesn't fail before the cleanup.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { prefsFile } from '@fern/core/storage/prefs';

const LEGACY_TASKS = ['transaction_reminder_work_v2', 'transaction_reminder_work_test', 'androidx.work.scheduler'];
const LEGACY_PREFS = ['androidx.work.workdb', 'androidx.work.scheduler'];

for (const name of LEGACY_TASKS) {
  if (!TaskManager.isTaskDefined(name)) {
    TaskManager.defineTask(name, async () => BackgroundTask.BackgroundTaskResult.Success);
  }
}

export async function cleanUpLegacyWork(): Promise<void> {
  for (const name of LEGACY_TASKS) {
    if (await TaskManager.isTaskRegisteredAsync(name)) await BackgroundTask.unregisterTaskAsync(name);
  }
  for (const file of LEGACY_PREFS) prefsFile(file).clear();
}
