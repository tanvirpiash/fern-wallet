import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { BackgroundTaskResult } from 'expo-background-task';
import { injectable } from '@ivy/di/Hilt';
import { Context as AndroidContext } from '@ivy/android/content/Context';
import { Intent } from '@ivy/android/content/Intent';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { AppStarter } from '@ivy/domain/AppStarter';
import { atEndOfDay } from '@ivy/legacy/utils/DateExt';
import { R } from '@ivy/R';
import { IvyNotificationChannel } from '@ivy/wallet/android/notification/IvyNotificationChannel';
import { NotificationCompat } from '@ivy/wallet/android/notification/IvyNotification';
import { NotificationService } from '@ivy/wallet/android/notification/NotificationService';

/**
 * `@HiltWorker class TransactionReminderWorker @AssistedInject constructor(...) : CoroutineWorker(appContext, params)`
 *
 * NOTE(port): there is no WorkManager on React Native. The worker keeps its shape; it is run as an
 * `expo-background-task` task (see `TransactionReminderLogic`) and built by
 * `TransactionReminderWorker_AssistedFactory` (Hilt's `HiltWorkerFactory`). `Result.success()` ->
 * `BackgroundTaskResult.Success`. `params` (`WorkerParameters`) has no equivalent and is unused.
 */
export class TransactionReminderWorker {
  static readonly MINIMUM_TRANSACTIONS_PER_DAY = 1;

  /** `CoroutineWorker.applicationContext` */
  readonly applicationContext: AndroidContext;

  constructor(
    /** @Assisted */ appContext: AndroidContext,
    /** @Assisted */ readonly params: unknown,
    private readonly transactionDao: TransactionDao,
    private readonly notificationService: NotificationService,
    private readonly sharedPrefs: SharedPrefs,
    private readonly appStarter: AppStarter,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    this.applicationContext = appContext;
  }

  doWork(): Effect.Effect<BackgroundTaskResult> {
    return Effect.gen({ self: this }, function* () {
      // withContext(Dispatchers.IO) {
      // with(timeConverter) {
      const transactionsToday = yield* this.transactionDao.findAllBetween(
        this.timeConverter.toUTC(this.timeProvider.localDateNow().atStartOfDay()), // startDate
        this.timeConverter.toUTC(atEndOfDay(this.timeProvider.localDateNow())), // endDate
      );
      // }

      const showNotifications = this.fetchShowNotifications();

      // Double check is needed because the user can switch off notifications in settings after it has been scheduled to show notifications for the next day
      if (transactionsToday.length < TransactionReminderWorker.MINIMUM_TRANSACTIONS_PER_DAY && showNotifications) {
        // Have less than 1 two transactions today, remind them

        const notification = this.notificationService
          .defaultIvyNotification(
            IvyNotificationChannel.TRANSACTION_REMINDER, // channel
            true, // autoCancel
            NotificationCompat.PRIORITY_HIGH, // priority
          )
          .setContentTitle('Ivy Wallet')
          .setContentText(this.randomText())
          // NOTE(port): `PendingIntent.getActivity(applicationContext, 1, rootIntent,
          // FLAG_CANCEL_CURRENT | FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE)` -> the root deep-link `Intent`.
          .setContentIntent(Intent.fromUrl(this.appStarter.getRootIntent()));

        this.notificationService.showNotification(notification, 1);
      }

      return BackgroundTaskResult.Success;
      // }
    });
  }

  private randomText(): string {
    // listOf(...).shuffled().first()
    const texts = [
      stringRes(R.string.notification_1),
      stringRes(R.string.notification_2),
      stringRes(R.string.notification_3),
    ];
    for (let i = texts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [texts[i], texts[j]] = [texts[j], texts[i]];
    }
    return texts[0];
  }

  private fetchShowNotifications(): boolean {
    return this.sharedPrefs.getBoolean(SharedPrefs.SHOW_NOTIFICATIONS, true);
  }
}

/** NOTE(port): what Hilt generates for `@AssistedInject` (used instead of `HiltWorkerFactory`). */
export class TransactionReminderWorker_AssistedFactory {
  static readonly Tag = Context.Service<TransactionReminderWorker_AssistedFactory>(
    'com.ivy.wallet.domain.deprecated.logic.notification.TransactionReminderWorker_AssistedFactory',
  );
  static readonly layer: Layer.Layer<TransactionReminderWorker_AssistedFactory> = injectable(
    TransactionReminderWorker_AssistedFactory.Tag,
    () => [TransactionDao, NotificationService, SharedPrefs, AppStarter, TimeProvider, TimeConverter] as const,
    (transactionDao, notificationService, sharedPrefs, appStarter, timeProvider, timeConverter) =>
      new TransactionReminderWorker_AssistedFactory(
        transactionDao,
        notificationService,
        sharedPrefs,
        appStarter,
        timeProvider,
        timeConverter,
      ),
  );

  constructor(
    private readonly transactionDao: TransactionDao,
    private readonly notificationService: NotificationService,
    private readonly sharedPrefs: SharedPrefs,
    private readonly appStarter: AppStarter,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {}

  create(appContext: AndroidContext, params: unknown): TransactionReminderWorker {
    return new TransactionReminderWorker(
      appContext,
      params,
      this.transactionDao,
      this.notificationService,
      this.sharedPrefs,
      this.appStarter,
      this.timeProvider,
      this.timeConverter,
    );
  }
}
