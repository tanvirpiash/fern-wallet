import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import type { Context as AndroidContext } from '@ivy/android/content/Context';
import { CoroutineWorker, ListenableWorker, type WorkerParameters } from '@ivy/androidx/work';
import { appRuntime } from '@ivy/di/AppRuntime';
import { injectable } from '@ivy/di/Hilt';
import { DriveBackupPrefs } from '../data/DriveBackupPrefs';
import { DriveBackupUseCase } from '../domain/DriveBackupUseCase';

/**
 * `@HiltWorker class DriveAutoBackupWorker @AssistedInject constructor(...) : CoroutineWorker(appContext, params)`
 *
 * NOTE(port): runs on the `@ivy/androidx/work` runtime (WorkManager on expo-background-task; the unique work's task
 * is defined in `DriveAutoBackupScheduler.ts`). `runAttemptCount` and `Result.retry()` (exponential backoff from
 * the scheduler's backoff criteria) behave like WorkManager. The runtime builds the worker with `createWorker`,
 * through `DriveAutoBackupWorker_AssistedFactory` from the app runtime (Hilt's `HiltWorkerFactory`).
 */
export class DriveAutoBackupWorker extends CoroutineWorker {
  /** NOTE(port): `DriveAutoBackupWorker::class.java.name` (see `WorkerClass`). */
  static readonly workerClassName = 'com.ivy.drivebackup.work.DriveAutoBackupWorker';

  constructor(
    /** @Assisted */ appContext: AndroidContext,
    /** @Assisted */ params: WorkerParameters,
    private readonly driveBackupUseCase: DriveBackupUseCase,
    private readonly prefs: DriveBackupPrefs,
  ) {
    super(appContext, params);
  }

  override doWork(): Effect.Effect<ListenableWorker.Result> {
    return Effect.gen({ self: this }, function* () {
      const settings = Option.getOrThrow(yield* Stream.runHead(this.prefs.settings));
      if (!settings.connected || !settings.autoBackupEnabled) {
        return ListenableWorker.Result.success();
      }

      const result = yield* this.driveBackupUseCase.backup();
      return Result.match(result, {
        onFailure: (error) => {
          switch (error._tag) {
            // Retrying won't help until the user reconnects in the app
            case 'ConsentRequired':
              return ListenableWorker.Result.failure();
            case 'Failure':
              return this.runAttemptCount < DriveAutoBackupWorker.MAX_ATTEMPTS
                ? ListenableWorker.Result.retry()
                : ListenableWorker.Result.failure();
          }
        },
        onSuccess: () => ListenableWorker.Result.success(),
      });
    });
  }

  private static readonly MAX_ATTEMPTS = 3;

  /**
   * NOTE(port): `HiltWorkerFactory.createWorker(…)` for this class. Headless start: builds the app runtime
   * (IvyAndroidApp.onCreate) when the task runs while the app is closed. Dynamic import: IvyAndroidApp imports the
   * whole DI graph (incl. this module), a static import would create an import cycle at module init.
   */
  static createWorker(appContext: AndroidContext, params: WorkerParameters): Promise<DriveAutoBackupWorker> {
    return import('@ivy/wallet/IvyAndroidApp')
      .then(({ ensureAppRuntime }) => ensureAppRuntime())
      .then(() =>
        appRuntime().runPromise(
          Effect.gen(function* () {
            const factory = yield* DriveAutoBackupWorker_AssistedFactory.Tag;
            return factory.create(appContext, params);
          }).pipe(Effect.provide(DriveAutoBackupWorker_AssistedFactory.layer)),
        ),
      );
  }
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

  create(appContext: AndroidContext, params: WorkerParameters): DriveAutoBackupWorker {
    return new DriveAutoBackupWorker(appContext, params, this.driveBackupUseCase, this.prefs);
  }
}
