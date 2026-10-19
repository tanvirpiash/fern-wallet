import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { Context as AndroidContext } from '@ivy/android/content/Context';
import {
  defineUniqueWork,
  ExistingPeriodicWorkPolicy,
  PeriodicWorkRequestBuilder,
  WorkManager,
} from '@ivy/androidx/work';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { TimeUnit } from '@ivy/java/util';
import { timeNowLocal, toEpochSeconds } from '@ivy/legacy/utils/DateExt';
import { TransactionReminderWorker } from './TransactionReminderWorker';

/**
 * @deprecated Use FP style, look into `domain.fp` package
 *
 * NOTE(port): WorkManager → the `@ivy/androidx/work` runtime on `expo-background-task` (timing is best-effort, see
 * its header). The unique works' tasks are defined at the bottom of this file, so this module must be imported at
 * app start (`index.ts`).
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
    const workBuilder = PeriodicWorkRequestBuilder(TransactionReminderWorker, 5, TimeUnit.MINUTES);

    WorkManager.getInstance(this.appContext).enqueueUniquePeriodicWork(
      TransactionReminderLogic.UNIQUE_WORK_NAME_TEST,
      ExistingPeriodicWorkPolicy.REPLACE,
      workBuilder.build(),
    );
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

    const workBuilder = PeriodicWorkRequestBuilder(TransactionReminderWorker, 24, TimeUnit.HOURS);
    if (initialDelaySeconds > 0) {
      workBuilder.setInitialDelay(initialDelaySeconds, TimeUnit.SECONDS);
    }

    WorkManager.getInstance(this.appContext).enqueueUniquePeriodicWork(
      TransactionReminderLogic.UNIQUE_WORK_NAME_V2,
      ExistingPeriodicWorkPolicy.KEEP,
      workBuilder.build(),
    );
  }

  private fetchShowNotifications(): boolean {
    return this.sharedPrefs.getBoolean(SharedPrefs.SHOW_NOTIFICATIONS, true);
  }
}

// NOTE(port): WorkManager's scheduler for these unique works (expo-task-manager needs the tasks at module scope).
for (const uniqueWorkName of [
  TransactionReminderLogic.UNIQUE_WORK_NAME_V2,
  TransactionReminderLogic.UNIQUE_WORK_NAME_TEST,
]) {
  defineUniqueWork(uniqueWorkName, () => TransactionReminderWorker);
}
