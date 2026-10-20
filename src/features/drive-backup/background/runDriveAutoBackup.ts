/**
 * The auto-backup run (Kotlin `DriveAutoBackupWorker.doWork`): nothing to do unless Drive is connected and
 * auto-backup is on; a missing consent stops until the user reconnects in the app (no retry); other failures are
 * retried by the system. Returns `false` to ask for a retry.
 * Transitional: runs the not-yet-migrated Drive backup code through the app runtime.
 */
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import { appRuntime } from '@ivy/di/AppRuntime';
import { DriveBackupPrefs } from '@ivy/drivebackup/data/DriveBackupPrefs';
import { DriveBackupUseCase } from '@ivy/drivebackup/domain/DriveBackupUseCase';
import { ensureAppRuntime } from '@ivy/wallet/IvyAndroidApp';

export async function runDriveAutoBackup(): Promise<boolean> {
  await ensureAppRuntime();
  return appRuntime().runPromise(
    Effect.gen(function* () {
      const prefs = yield* DriveBackupPrefs.Tag;
      const settings = Option.getOrThrow(yield* Stream.runHead(prefs.settings));
      if (!settings.connected || !settings.autoBackupEnabled) return true;
      const useCase = yield* DriveBackupUseCase.Tag;
      const result = yield* useCase.backup();
      return Result.match(result, {
        onSuccess: () => true,
        onFailure: (error) => error._tag === 'ConsentRequired',
      });
    }),
  );
}
