import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Notifications from 'expo-notifications';
import { Context } from '@ivy/android/content/Context';
import { injectable } from '@ivy/di/Hilt';
import { R } from '@ivy/R';
import { IvyNotification, NotificationCompat } from './IvyNotification';
import type { IvyNotificationChannel } from './IvyNotificationChannel';

/** NOTE(port): `ContextCompat.getColor(context, R.color.green)` (`#14CC9E`); the generated `R` has no colors. */
const COLOR_GREEN = 0xff14cc9e | 0;

export class NotificationService {
  static readonly Tag = EffectContext.Service<NotificationService>('com.ivy.wallet.android.notification.NotificationService');
  static readonly layer: Layer.Layer<NotificationService> = injectable(
    NotificationService.Tag,
    () => [Context] as const,
    (context) => new NotificationService(context),
  );

  constructor(
    // @ApplicationContext
    private readonly context: Context,
  ) {}

  defaultIvyNotification(
    channel: IvyNotificationChannel,
    autoCancel: boolean = true,
    priority: number = NotificationCompat.PRIORITY_HIGH,
  ): IvyNotification {
    const ivyNotification = new IvyNotification(this.context, channel);
    const color = COLOR_GREEN;
    ivyNotification
      .setSmallIcon(R.drawable.ic_notification)
      .setColor(color)
      .setPriority(priority)
      .setColorized(true)
      .setLights(color, 1000, 200)
      .setAutoCancel(autoCancel);
    return ivyNotification;
  }

  /**
   * NOTE(port): `NotificationManager.createNotificationChannel` / `notify` -> expo-notifications
   * `setNotificationChannelAsync` / `scheduleNotificationAsync` (immediate trigger on the channel). The Kotlin
   * function is synchronous, so the async work is fire-and-forget; failures are logged like `printStackTrace()`.
   */
  showNotification(
    notification: NotificationCompat.Builder,
    notificationId: number,
  ): void {
    void (async () => {
      try {
        // Register the channel with the system
        if (!(notification instanceof IvyNotification)) {
          throw new TypeError('ClassCastException: notification is not an IvyNotification');
        }
        const channel = notification.ivyChannel.create(this.context);

        const { id, ...channelInput } = channel;
        await Notifications.setNotificationChannelAsync(id, channelInput);
        await Notifications.scheduleNotificationAsync({
          identifier: String(notificationId),
          content: notification.build(),
          trigger: { channelId: id },
        });
      } catch (e) {
        console.error(e); // e.printStackTrace()
      }
    })();
  }

  /** NOTE(port): `NotificationManager.cancel(id)` -> `dismissNotificationAsync` (fire-and-forget). */
  dismissNotification(notificationId: number): void {
    void Notifications.dismissNotificationAsync(String(notificationId));
  }
}
