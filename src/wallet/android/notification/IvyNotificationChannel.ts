import { AndroidImportance, type NotificationChannelInput } from 'expo-notifications';
import type { Context } from '@ivy/android/content/Context';

/**
 * NOTE(port): `android.app.NotificationChannel` -> the expo-notifications channel config, registered with
 * `Notifications.setNotificationChannelAsync(id, channel)` (see `NotificationService.showNotification`).
 */
export type NotificationChannel = NotificationChannelInput & { readonly id: string };

/**
 * NOTE(port): `NotificationManager.IMPORTANCE_*` (Android ints) -> expo-notifications `AndroidImportance`.
 * `R.color.green` (`#14CC9E`) -> hex string (expo-notifications takes `#RRGGBB`); the generated `R` has no colors.
 */
const COLOR_GREEN = '#14CC9E';

export class IvyNotificationChannel {
  static readonly TRANSACTION_REMINDER = new IvyNotificationChannel(
    'TRANSACTION_REMINDER',
    0,
    'transaction_reminder',
    'Transaction reminder',
    'Reminding you to record your transactions on a daily basis.',
    AndroidImportance.HIGH,
    false,
  );

  private constructor(
    readonly name: string,
    readonly ordinal: number,
    readonly channelId: string,
    readonly channelName: string,
    readonly description: string,
    readonly importance: AndroidImportance = AndroidImportance.MAX,
    readonly bypassDnd: boolean = true,
  ) {}

  static values(): IvyNotificationChannel[] {
    return [IvyNotificationChannel.TRANSACTION_REMINDER];
  }

  static valueOf(name: string): IvyNotificationChannel {
    const v = IvyNotificationChannel.values().find((it) => it.name === name);
    if (v === undefined) throw new Error(`IllegalArgumentException: No enum constant IvyNotificationChannel.${name}`);
    return v;
  }

  toString(): string {
    return this.name;
  }

  // @SuppressLint("WrongConstant")
  create(_context: Context): NotificationChannel {
    // Create the NotificationChannel, but only on API 26+ because
    // the NotificationChannel class is new and not in the support library
    const colorPurple = COLOR_GREEN; // ContextCompat.getColor(context, R.color.green)
    return {
      id: this.channelId,
      name: this.channelName,
      importance: this.importance,
      description: this.description,
      lightColor: colorPurple,
      enableLights: true,
      enableVibrate: true,
      bypassDnd: false,
    };
  }
}
