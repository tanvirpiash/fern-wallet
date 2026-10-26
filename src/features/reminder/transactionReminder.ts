/**
 * Daily "record your transactions" reminder at 8 PM (Kotlin `TransactionReminderWorker`: remind when fewer than 1
 * transaction was recorded today, unless notifications are switched off in Settings).
 *
 * Expo-native: instead of a worker that wakes up daily and checks, the reminders are scheduled as `expo-notifications`
 * DATE triggers for the next `DAYS_AHEAD` evenings. Today's is skipped once a transaction for today exists; the
 * schedule is rebuilt whenever transactions change, the setting or the app's time zone changes, the app starts or
 * comes to the foreground.
 * "8 PM" and "today" are in the app zone (`zone()` of `@fern/core/time/clock`).
 */
import type { LocalDate, LocalDateTime } from '@js-joda/core';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { onTablesChanged, queryScalar } from '@fern/core/db/database';
import { t } from '@fern/core/i18n';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { nowLocal, toUTC } from '@fern/core/time/clock';

const CHANNEL_ID = 'transaction_reminder';
const ID_PREFIX = 'transaction-reminder-';
const REMINDER_HOUR = 20;
const DAYS_AHEAD = 14;
const MINIMUM_TRANSACTIONS_PER_DAY = 1;

function epochMilli(value: LocalDateTime): number {
  return toUTC(value).toEpochMilli();
}

/**
 * Transactions dated on `day` (app zone), like the Kotlin worker's `findAllBetween(startOfDay, endOfDay)`. NOTE: up to
 * the day's last millisecond (Kotlin stopped at 23:59:59).
 */
async function countTransactionsOn(day: LocalDate): Promise<number> {
  return (
    (await queryScalar<number>(
      'SELECT COUNT(*) FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate',
      { startDate: epochMilli(day.atStartOfDay()), endDate: epochMilli(day.plusDays(1).atStartOfDay()) - 1 },
    )) ?? 0
  );
}

function randomText(): string {
  const texts = [t('notification_1'), t('notification_2'), t('notification_3')];
  return texts[Math.floor(Math.random() * texts.length)] ?? texts[0];
}

async function createChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Transaction reminder',
    description: 'Reminding you to record your transactions on a daily basis.',
    importance: Notifications.AndroidImportance.HIGH,
    bypassDnd: false,
    lightColor: '#14CC9E',
  });
}

/**
 * Asks for the notification permission (Android 13+: apps start without it, and the system never asks on its own)
 * unless it's granted or the system won't show the prompt again (denied twice). The channel is created first: Android
 * shows no prompt to an app without a channel. Returns whether notifications may be shown. Departs from Kotlin, which
 * only declared POST_NOTIFICATIONS — its reminders never showed on Android 13+.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  await createChannel();
  const granted = (await Notifications.requestPermissionsAsync()).granted;
  prefs.setBoolean(PrefKey.notificationPermissionAsked, true);
  return granted;
}

/**
 * App start, onboarding done: users upgrading from Kotlin (onboarded there, never asked) get the prompt once while
 * notifications are on. Not again after any prompt (here, at the end of onboarding or from Settings).
 */
export async function requestNotificationPermissionOnce(): Promise<void> {
  if (prefs.getBoolean(PrefKey.notificationPermissionAsked, false)) return;
  if (!prefs.getBoolean(PrefKey.showNotifications, true)) return;
  await requestNotificationPermission();
}

// One rebuild / cancel at a time, in call order: interleaved runs could leave reminders scheduled after a later run
// cancelled them (notifications switched off) or keep today's after a transaction for today was recorded.
let queue: Promise<unknown> = Promise.resolve();

function serialized(run: () => Promise<void>): Promise<void> {
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

async function cancelAll(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(ID_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

export function cancelTransactionReminders(): Promise<void> {
  return serialized(cancelAll);
}

/** Rebuilds the reminder schedule (none when notifications are off). */
export function scheduleTransactionReminders(now?: LocalDateTime): Promise<void> {
  return serialized(() => rebuild(now ?? nowLocal()));
}

async function rebuild(now: LocalDateTime): Promise<void> {
  await cancelAll();
  if (!prefs.getBoolean(PrefKey.showNotifications, true)) return;

  await createChannel();
  const today = now.toLocalDate();
  const recordedToday = (await countTransactionsOn(today)) >= MINIMUM_TRANSACTIONS_PER_DAY;
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = today.plusDays(i);
    const at = day.atTime(REMINDER_HOUR, 0);
    if (!at.isAfter(now) || (i === 0 && recordedToday)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_PREFIX}${day.toString()}`,
      content: {
        title: 'Fern Wallet',
        body: randomText(),
        color: '#14CC9E',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        autoDismiss: true,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: epochMilli(at), channelId: CHANNEL_ID },
    });
  }
}

let following = false;
let pending: ReturnType<typeof setTimeout> | null = null;

/**
 * Keeps the schedule current while the app runs (once): after transaction writes (debounced), when the notifications
 * or the time zone setting changes, and each time the app comes to the foreground. `isEnabled` = onboarding done (no reminders before).
 */
export function followTransactionReminders(isEnabled: () => boolean): void {
  if (following) return;
  following = true;
  const reschedule = () => {
    if (pending != null) clearTimeout(pending);
    pending = setTimeout(() => {
      pending = null;
      const run = isEnabled() ? scheduleTransactionReminders() : cancelTransactionReminders();
      run.catch((e: unknown) => console.warn('[reminder] scheduling failed', e));
    }, 1000);
  };
  onTablesChanged((tables) => {
    if (tables.has('transactions')) reschedule();
  });
  // back in the foreground: the 14-day window moves on and a changed device zone (no "Time zone" setting) is used
  AppState.addEventListener('change', (state) => {
    if (state === 'active') reschedule();
  });
  prefs.subscribe((key) => {
    if (
      key === PrefKey.showNotifications ||
      key === PrefKey.onboardingCompleted ||
      key === PrefKey.timeZone ||
      key === null
    ) {
      reschedule();
    }
  });
}
