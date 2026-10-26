/**
 * Keeps the daily reminder going while the app isn't opened: the schedule covers 14 evenings and is rebuilt when the
 * app runs, so without this task the reminders stopped after two weeks without opening the app (Kotlin's daily
 * worker reminded forever). An `expo-background-task` task (about once a day, when Android lets background work
 * run) rebuilds it. It needs no network, but expo-background-task runs every task in one worker that waits for a
 * network connection, so a phone that stays offline doesn't refresh (the schedule still covers 14 evenings).
 * Defined at module scope on every start (headless too): `index.ts` imports this module.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

export const REMINDER_REFRESH_TASK = 'TRANSACTION_REMINDER_REFRESH';
const ONE_DAY_MINUTES = 24 * 60;

TaskManager.defineTask(REMINDER_REFRESH_TASK, async () => {
  try {
    // dynamic imports: the database and the reminder pull in more of the app (headless start: nothing is open yet)
    const [{ openAppDatabase }, { PrefKey, prefs }, reminder] = await Promise.all([
      import('@fern/core/db/database'),
      import('@fern/core/storage/prefs'),
      import('./transactionReminder'),
    ]);
    if (prefs.getBoolean(PrefKey.onboardingCompleted, false)) {
      await openAppDatabase();
      await reminder.scheduleTransactionReminders();
    } else {
      await reminder.cancelTransactionReminders();
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    console.warn('[reminder] background refresh failed', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Registers the daily refresh once (an existing registration keeps its schedule). */
export async function registerReminderRefresh(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(REMINDER_REFRESH_TASK)) return;
  await BackgroundTask.registerTaskAsync(REMINDER_REFRESH_TASK, { minimumInterval: ONE_DAY_MINUTES });
}
