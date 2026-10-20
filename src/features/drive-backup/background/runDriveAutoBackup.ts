/**
 * The auto-backup run (Kotlin `DriveAutoBackupWorker.doWork`): nothing to do unless Drive is connected and
 * auto-backup is on; a missing consent stops until the user reconnects in the app (no retry); other failures are
 * retried by the system. Returns `false` to ask for a retry.
 */
import { ensureAppRuntime } from '@ivy/wallet/IvyAndroidApp';
import { readDriveBackupSettings } from '../data/driveBackupPrefs';
import { backup } from '../logic/driveBackup';

export async function runDriveAutoBackup(): Promise<boolean> {
  const settings = readDriveBackupSettings();
  if (!settings.connected || !settings.autoBackupEnabled) return true;
  // the backup zip is written by the legacy BackupDataUseCase (app runtime)
  await ensureAppRuntime();
  const result = await backup();
  return result.ok || result.error.kind === 'consentRequired';
}
