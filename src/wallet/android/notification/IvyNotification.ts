import { AndroidNotificationPriority, type NotificationContentInput } from 'expo-notifications';
import type { Context } from '@ivy/android/content/Context';
import type { Intent } from '@ivy/android/content/Intent';
import type { IvyNotificationChannel } from './IvyNotificationChannel';

/**
 * NOTE(port): the runtime has no `androidx.core.app.NotificationCompat`. This is the subset that the app uses,
 * building an expo-notifications `NotificationContentInput`. Priority constants keep the Android values.
 */
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace NotificationCompat {
  export const PRIORITY_MIN = -2;
  export const PRIORITY_LOW = -1;
  export const PRIORITY_DEFAULT = 0;
  export const PRIORITY_HIGH = 1;
  export const PRIORITY_MAX = 2;

  export class Builder {
    private smallIcon: string | null = null;
    private color: number | null = null;
    private priority: number = PRIORITY_DEFAULT;
    private colorized = false;
    private lights: readonly [number, number, number] | null = null;
    private autoCancel = false;
    private contentTitle: string | null = null;
    private contentText: string | null = null;
    private contentIntent: Intent | null = null;

    constructor(
      _context: Context,
      readonly channelId: string,
    ) {}

    /** NOTE(port): Expo uses the small icon from the app config (`expo-notifications` plugin `icon`). */
    setSmallIcon(icon: string): this {
      this.smallIcon = icon;
      return this;
    }

    setColor(argb: number): this {
      this.color = argb;
      return this;
    }

    setPriority(priority: number): this {
      this.priority = priority;
      return this;
    }

    /** NOTE(port): not supported by expo-notifications (stored only). */
    setColorized(colorized: boolean): this {
      this.colorized = colorized;
      return this;
    }

    /** NOTE(port): lights are configured on the channel in expo-notifications (stored only). */
    setLights(argb: number, onMs: number, offMs: number): this {
      this.lights = [argb, onMs, offMs];
      return this;
    }

    setAutoCancel(autoCancel: boolean): this {
      this.autoCancel = autoCancel;
      return this;
    }

    setContentTitle(title: string | null): this {
      this.contentTitle = title;
      return this;
    }

    setContentText(text: string | null): this {
      this.contentText = text;
      return this;
    }

    /** NOTE(port): `PendingIntent` -> the deep-link `Intent` is passed as notification `data.url`. */
    setContentIntent(intent: Intent | null): this {
      this.contentIntent = intent;
      return this;
    }

    build(): NotificationContentInput {
      return {
        title: this.contentTitle,
        body: this.contentText,
        data: {
          ...(this.contentIntent?.data != null ? { url: this.contentIntent.data } : {}),
          smallIcon: this.smallIcon,
          colorized: this.colorized,
          lights: this.lights,
        },
        priority: toAndroidPriority(this.priority),
        ...(this.color != null ? { color: argbToHex(this.color) } : {}),
        autoDismiss: this.autoCancel,
      };
    }
  }

  function toAndroidPriority(priority: number): AndroidNotificationPriority {
    if (priority <= PRIORITY_MIN) return AndroidNotificationPriority.MIN;
    if (priority === PRIORITY_LOW) return AndroidNotificationPriority.LOW;
    if (priority === PRIORITY_DEFAULT) return AndroidNotificationPriority.DEFAULT;
    if (priority === PRIORITY_HIGH) return AndroidNotificationPriority.HIGH;
    return AndroidNotificationPriority.MAX;
  }

  function argbToHex(argb: number): string {
    return `#${((argb >>> 0) & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;
  }
}

export class IvyNotification extends NotificationCompat.Builder {
  constructor(
    context: Context,
    readonly ivyChannel: IvyNotificationChannel,
  ) {
    super(context, ivyChannel.channelId);
  }
}
