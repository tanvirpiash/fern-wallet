import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Context as AndroidContext } from '@ivy/android/content/Context';
import { appRuntime } from '@ivy/di/AppRuntime';
import { injectable } from '@ivy/di/Hilt';
import { DriveBackupPrefs } from '../data/DriveBackupPrefs';
import { DriveBackupUseCase } from '../domain/DriveBackupUseCase';
import { DriveAutoBackupScheduler } from './DriveAutoBackupScheduler';

/**
 * `@HiltWorker class DriveAutoBackupWorker @AssistedInject constructor(...) : CoroutineWorker(appContext, params)`
 *
 * NOTE(port): there is no WorkManager on React Native. The worker keeps its shape and runs as an
 * `expo-background-task` task (defined at the bottom of this file — **this module must be imported at app start**),
 * built by `DriveAutoBackupWorker_AssistedFactory` (Hilt's `HiltWorkerFactory`).
 * `Result.success()` → `BackgroundTaskResult.Success`, `Result.failure()` → `Failed`. Background tasks can't ask
 * for a retry: `Result.retry()` → `Failed` (the OS runs the task again at its next interval), and there's no
 * `runAttemptCount` (always 0).
 */
export class DriveAutoBackupWorker {
  /** `CoroutineWorker.applicationContext` */
  readonly applicationContext: AndroidContext;

  /** `ListenableWorker.runAttemptCount` (see class note) */
  readonly runAttemptCount: number = 0;

  constructor(
    /** @Assisted */ appContext: AndroidContext,
    /** @Assisted */ readonly params: unknown,
    private readonly driveBackupUseCase: DriveBackupUseCase,
    private readonly prefs: DriveBackupPrefs,
  ) {
    this.applicationContext = appContext;
  }

  doWork(): Effect.Effect<BackgroundTask.BackgroundTaskResult> {
    return Effect.gen({ self: this }, function* () {
      const settings = Option.getOrThrow(yield* Stream.runHead(this.prefs.settings));
      if (!settings.connected || !settings.autoBackupEnabled) {
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const result = yield* this.driveBackupUseCase.backup();
      return Result.match(result, {
        onFailure: (error) => {
          switch (error._tag) {
            // Retrying won't help until the user reconnects in the app
            case 'ConsentRequired':
              return BackgroundTask.BackgroundTaskResult.Failed;
            case 'Failure':
              return this.runAttemptCount < DriveAutoBackupWorker.MAX_ATTEMPTS
                ? BackgroundTask.BackgroundTaskResult.Failed // Result.retry()
                : BackgroundTask.BackgroundTaskResult.Failed;
          }
        },
        onSuccess: () => BackgroundTask.BackgroundTaskResult.Success,
      });
    });
  }

  private static readonly MAX_ATTEMPTS = 3;
}

/** NOTE(port): what Hilt generates for `@AssistedInject` (used instead of `HiltWorkerFactory`). */
export class DriveAutoBackupWorker_AssistedFactory {
  static readonly Tag = EffectContext.Service<DriveAutoBackupWorker_AssistedFactory>(
    'com.ivy.drivebackup.work.DriveAutoBackupWorker_AssistedFactory',
  );
  static readonly layer: Layer.Layer<DriveAutoBackupWorker_AssistedFactory> = injectable(
    DriveAutoBackupWorker_AssistedFactory.Tag,
    () => [DriveBackupUseCase, DriveBackupPrefs] as const,
    (driveBackupUseCase, prefs) => new DriveAutoBackupWorker_AssistedFactory(driveBackupUseCase, prefs),
  );

  constructor(
    private readonly driveBackupUseCase: DriveBackupUseCase,
    private readonly prefs: DriveBackupPrefs,
  ) {}

  create(appContext: AndroidContext, params: unknown): DriveAutoBackupWorker {
    return new DriveAutoBackupWorker(appContext, params, this.driveBackupUseCase, this.prefs);
  }
}

/**
 * NOTE(port): WorkManager runs `DriveAutoBackupWorker` for the unique work name; with expo-task-manager the task
 * must be defined in the global scope, so this module has to be imported at app start (e.g. from the app entry
 * point). The worker is built through the app runtime (Hilt graph).
 */
function runDriveAutoBackupWorker(taskName: string): Promise<BackgroundTask.BackgroundTaskResult> {
  // NOTE(port, D1): headless start — build the app runtime (IvyAndroidApp.onCreate) when the task runs while the app
  // is closed. Dynamic import: IvyAndroidApp imports the whole DI graph (incl. this module), a static import would
  // create an import cycle at module init.
  return import('@ivy/wallet/IvyAndroidApp')
    .then(({ ensureAppRuntime }) => ensureAppRuntime())
    .then(() =>
      appRuntime().runPromise(
        Effect.gen(function* () {
          const appContext = yield* AndroidContext.Tag;
          const factory = yield* DriveAutoBackupWorker_AssistedFactory.Tag;
          return yield* factory.create(appContext, { taskName }).doWork();
        }).pipe(Effect.provide(DriveAutoBackupWorker_AssistedFactory.layer), Effect.provide(AndroidContext.layer)),
      ),
    )
    .catch((e: unknown) => {
      console.error(`[runDriveAutoBackupWorker] failed`, e);
      return BackgroundTask.BackgroundTaskResult.Failed;
    });
}

if (!TaskManager.isTaskDefined(DriveAutoBackupScheduler.WORK_NAME)) {
  TaskManager.defineTask(DriveAutoBackupScheduler.WORK_NAME, () =>
    runDriveAutoBackupWorker(DriveAutoBackupScheduler.WORK_NAME),
  );
}
