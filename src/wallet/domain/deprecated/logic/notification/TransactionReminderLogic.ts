import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { injectable } from '@ivy/di/Hilt';
import { appRuntime } from '@ivy/di/AppRuntime';
import { Context as AndroidContext } from '@ivy/android/content/Context';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { timeNowLocal, toEpochSeconds } from '@ivy/legacy/utils/DateExt';
import { TransactionReminderWorker_AssistedFactory } from './TransactionReminderWorker';

/**
 * @deprecated Use FP style, look into `domain.fp` package
 *
 * NOTE(port): WorkManager periodic work -> `expo-background-task` (+ `expo-task-manager` task definitions
 * below). Background tasks only support a minimum interval (>= 15 min, OS-scheduled): there is no initial
 * delay, so `initialDelaySeconds` is computed but can't be applied; `REPLACE` re-registers, `KEEP` skips an
 * already registered task.
 */
export class TransactionReminderLogic {
  static readonly Tag = Context.Service<TransactionReminderLogic>(
    'com.ivy.wallet.domain.deprecated.logic.notification.TransactionReminderLogic',
  );
  static readonly layer: Layer.Layer<TransactionReminderLogic> = injectable(
    TransactionReminderLogic.Tag,
    () => [AndroidContext, SharedPrefs] as const,
    (appContext, sharedPrefs) => new TransactionReminderLogic(appContext, sharedPrefs),
  );

  constructor(
    /** @ApplicationContext */
    private readonly appContext: AndroidContext,
    private readonly sharedPrefs: SharedPrefs,
  ) {}

  /** @internal (Kotlin `private const val`, shared with the task definitions below) */
  static readonly UNIQUE_WORK_NAME_V1 = 'transaction_reminder_work';
  /** @internal */
  static readonly UNIQUE_WORK_NAME_V2 = 'transaction_reminder_work_v2';
  /** @internal */
  static readonly UNIQUE_WORK_NAME_TEST = 'transaction_reminder_work_test';

  testNow(): void {
    // PeriodicWorkRequestBuilder<TransactionReminderWorker>(5, TimeUnit.MINUTES)
    const minimumIntervalMinutes = 5;

    // enqueueUniquePeriodicWork(UNIQUE_WORK_NAME_TEST, ExistingPeriodicWorkPolicy.REPLACE, …)
    void BackgroundTask.unregisterTaskAsync(TransactionReminderLogic.UNIQUE_WORK_NAME_TEST)
      .catch(() => undefined)
      .then(() =>
        BackgroundTask.registerTaskAsync(TransactionReminderLogic.UNIQUE_WORK_NAME_TEST, {
          minimumInterval: minimumIntervalMinutes,
        }),
      )
      .catch((e: unknown) => console.error(e));
  }

  scheduleReminder(): void {
    if (!this.fetchShowNotifications()) {
      return;
    }

    const timeNowLocalValue = timeNowLocal();
    const today8PM = timeNowLocal().withHour(20).withMinute(0);

    const initialDelaySeconds = today8PM.isAfter(timeNowLocalValue)
      ? // 8 PM is in the future, we can start reminder today
        toEpochSeconds(today8PM) - toEpochSeconds(timeNowLocalValue)
      : // 8 PM has passed, we'll start reminding from tomorrow
        toEpochSeconds(today8PM.plusDays(1)) - toEpochSeconds(timeNowLocalValue);

    // PeriodicWorkRequestBuilder<TransactionReminderWorker>(24, TimeUnit.HOURS)
    const minimumIntervalMinutes = 24 * 60;
    if (initialDelaySeconds > 0) {
      // workBuilder.setInitialDelay(initialDelaySeconds, TimeUnit.SECONDS)
      // NOTE(port): not supported by expo-background-task (see class note).
    }

    // enqueueUniquePeriodicWork(UNIQUE_WORK_NAME_V2, ExistingPeriodicWorkPolicy.KEEP, …)
    void TaskManager.isTaskRegisteredAsync(TransactionReminderLogic.UNIQUE_WORK_NAME_V2)
      .then((registered) =>
        registered
          ? undefined
          : BackgroundTask.registerTaskAsync(TransactionReminderLogic.UNIQUE_WORK_NAME_V2, {
              minimumInterval: minimumIntervalMinutes,
            }),
      )
      .catch((e: unknown) => console.error(e));
  }

  private fetchShowNotifications(): boolean {
    return this.sharedPrefs.getBoolean(SharedPrefs.SHOW_NOTIFICATIONS, true);
  }
}

/**
 * NOTE(port): WorkManager runs `TransactionReminderWorker` for the unique work names above; with
 * expo-task-manager the tasks must be defined in the global scope, so this module has to be imported at
 * app start (e.g. from the app entry point). The worker is built through the app runtime (Hilt graph).
 */
function runTransactionReminderWorker(taskName: string): Promise<BackgroundTask.BackgroundTaskResult> {
  // NOTE(port, D1): headless start — build the app runtime (IvyAndroidApp.onCreate) when the task runs while the app
  // is closed. Dynamic import: IvyAndroidApp imports the whole DI graph (incl. this module), a static import would
  // create an import cycle at module init.
  return import('@ivy/wallet/IvyAndroidApp')
    .then(({ ensureAppRuntime }) => ensureAppRuntime())
    .then(() =>
      appRuntime().runPromise(
        Effect.gen(function* () {
          const appContext = yield* AndroidContext.Tag;
          const factory = yield* TransactionReminderWorker_AssistedFactory.Tag;
          return yield* factory.create(appContext, { taskName }).doWork();
        }).pipe(Effect.provide(TransactionReminderWorker_AssistedFactory.layer), Effect.provide(AndroidContext.layer)),
      ),
    )
    .catch((e: unknown) => {
      console.error(`[runTransactionReminderWorker] failed`, e);
      return BackgroundTask.BackgroundTaskResult.Failed;
    });
}

for (const taskName of [TransactionReminderLogic.UNIQUE_WORK_NAME_V2, TransactionReminderLogic.UNIQUE_WORK_NAME_TEST]) {
  if (!TaskManager.isTaskDefined(taskName)) {
    TaskManager.defineTask(taskName, () => runTransactionReminderWorker(taskName));
  }
}
