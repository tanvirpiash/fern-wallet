/**
 * The auto-backup run (Kotlin `DriveAutoBackupWorker.doWork`): nothing to do unless Drive is connected and
 * auto-backup is on; a missing consent stops until the user reconnects in the app. Returns `false` when the backup
 * failed for another reason (reported as a failed run; it is tried again on the next daily run, not sooner).
 */
import { openAppDatabase } from '@fern/core/db/database';
import { readDriveBackupSettings } from '../data/driveBackupPrefs';
import { backup } from '../logic/driveBackup';

export async function runDriveAutoBackup(): Promise<boolean> {
  const settings = readDriveBackupSettings();
  if (!settings.connected || !settings.autoBackupEnabled) return true;
  // the backup reads every table (the app may not be running)
  await openAppDatabase();
  const result = await backup();
  return result.ok || result.error.kind === 'consentRequired';
}
