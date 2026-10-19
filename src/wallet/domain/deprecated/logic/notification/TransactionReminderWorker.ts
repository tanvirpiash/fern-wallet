import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { Context as AndroidContext } from '@ivy/android/content/Context';
import { CoroutineWorker, ListenableWorker, type WorkerParameters } from '@ivy/androidx/work';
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
 * NOTE(port): runs on the `@ivy/androidx/work` runtime (WorkManager on expo-background-task; the unique works'
 * tasks are defined in `TransactionReminderLogic.ts`). The runtime builds the worker with `createWorker`, through
 * `TransactionReminderWorker_AssistedFactory` from the app runtime (Hilt's `HiltWorkerFactory`).
 */
export class TransactionReminderWorker extends CoroutineWorker {
  static readonly MINIMUM_TRANSACTIONS_PER_DAY = 1;

  /** NOTE(port): `TransactionReminderWorker::class.java.name` (see `WorkerClass`). */
  static readonly workerClassName = 'com.ivy.wallet.domain.deprecated.logic.notification.TransactionReminderWorker';

  constructor(
    /** @Assisted */ appContext: AndroidContext,
    /** @Assisted */ params: WorkerParameters,
    private readonly transactionDao: TransactionDao,
    private readonly notificationService: NotificationService,
    private readonly sharedPrefs: SharedPrefs,
    private readonly appStarter: AppStarter,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super(appContext, params);
  }

  override doWork(): Effect.Effect<ListenableWorker.Result> {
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
          .setContentTitle('Fern Wallet') // NOTE(port): 'Ivy Wallet' in Kotlin (user decision: Fern branding)
          .setContentText(this.randomText())
          // NOTE(port): `PendingIntent.getActivity(applicationContext, 1, rootIntent,
          // FLAG_CANCEL_CURRENT | FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE)` -> the root deep-link `Intent`.
          .setContentIntent(Intent.fromUrl(this.appStarter.getRootIntent()));

        this.notificationService.showNotification(notification, 1);
      }

      return ListenableWorker.Result.success();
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

  /**
   * NOTE(port): `HiltWorkerFactory.createWorker(…)` for this class. Headless start: builds the app runtime
   * (IvyAndroidApp.onCreate) when the task runs while the app is closed. Dynamic import: IvyAndroidApp imports the
   * whole DI graph (incl. this module), a static import would create an import cycle at module init.
   */
  static createWorker(appContext: AndroidContext, params: WorkerParameters): Promise<TransactionReminderWorker> {
    return import('@ivy/wallet/IvyAndroidApp')
      .then(({ ensureAppRuntime }) => ensureAppRuntime())
      .then(() =>
        appRuntime().runPromise(
          Effect.gen(function* () {
            const factory = yield* TransactionReminderWorker_AssistedFactory.Tag;
            return factory.create(appContext, params);
          }).pipe(Effect.provide(TransactionReminderWorker_AssistedFactory.layer)),
        ),
      );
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

  create(appContext: AndroidContext, params: WorkerParameters): TransactionReminderWorker {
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
