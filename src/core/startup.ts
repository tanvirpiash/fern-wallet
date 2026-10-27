/**
 * App start (UI process), run once by the root layout before the first screen renders:
 *  - app-wide followers: query invalidation on data / settings changes, the app gate, the app lock, reminder
 *    rescheduling;
 *  - the database: opened (created on the first start) before anything reads it (the open starts as the bundle loads:
 *    `db/openAtLaunch`);
 *  - the saved theme read, then Home's data prefetched (once onboarding is done) while Main mounts;
 *  - when the JS thread is first idle: reminders scheduled (once onboarding is done) and their daily background refresh
 *    registered; the notification permission asked once for users who finished onboarding without being asked
 *    (Kotlin upgraders), after unlocking.
 *
 * Headless starts (background tasks, `index.ts` imports) don't run this: each task opens what it needs itself
 * (Drive auto-backup: `openAppDatabase()` in `runDriveAutoBackup`; reminder refresh: `reminderRefreshTask`). Opening is
 * idempotent per JS runtime: a task that already opened the database leaves nothing to do here.
 */
import { useEffect, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { Theme } from '@fern/features/settings/data/settings';
import { initStartDayOfMonth, setTheme, useAppContext } from '@fern/core/appContext';
import { followAppGate } from '@fern/core/appGate';
import { openAppDatabase, queryScalar } from '@fern/core/db/database';
import { connectQueryInvalidation } from '@fern/core/query';
import { followClockChanges } from '@fern/core/clockChanges';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { followAppLock, useAppLock } from '@fern/features/app-lock/appLock';
import { prefetchHome } from '@fern/features/home/hooks/useHomeScreen';
import { registerReminderRefresh } from '@fern/features/reminder/reminderRefreshTask';
import {
  followTransactionReminders,
  requestNotificationPermissionOnce,
  scheduleTransactionReminders,
} from '@fern/features/reminder/transactionReminder';

let starting: Promise<void> | null = null;

/** The one-time app start (idempotent; a failed start can be retried). */
export function startApp(): Promise<void> {
  starting ??= runStart().catch((e: unknown) => {
    starting = null;
    throw e;
  });
  return starting;
}

async function runStart(): Promise<void> {
  const remindersEnabled = () => prefs.getBoolean(PrefKey.onboardingCompleted, false);
  connectQueryInvalidation();
  followClockChanges();
  followAppGate();
  followAppLock();
  followTransactionReminders(remindersEnabled);
  await openAppDatabase();
  // the saved theme before the splash screen hides (the first frame would show the default light theme)
  await loadTheme(Appearance.getColorScheme() === 'dark').catch((e: unknown) =>
    console.warn('[startup] theme load failed', e),
  );
  // Main is the first screen: its data loads while the screen mounts (the screen's query finds it running)
  if (remindersEnabled()) void prefetchHome();
  // native calls the first screen doesn't need: after it, when the JS thread is idle
  requestIdleCallback(() => {
    if (remindersEnabled()) {
      scheduleTransactionReminders().catch((e: unknown) => console.warn('[startup] reminder scheduling failed', e));
      whenUnlocked(() =>
        requestNotificationPermissionOnce().catch((e: unknown) =>
          console.warn('[startup] notification permission request failed', e),
        ),
      );
    }
    // also before onboarding: the task does nothing until it's done
    registerReminderRefresh().catch((e: unknown) => console.warn('[startup] reminder refresh registration failed', e));
  });
}

/** Runs `work` now, or once the app is unlocked: no permission prompt over the lock screen / its system prompt. */
function whenUnlocked(work: () => void): void {
  if (!useAppLock.getState().locked) {
    work();
    return;
  }
  const off = useAppLock.subscribe((s) => {
    if (s.locked) return;
    off();
    work();
  });
}

export type AppStart =
  | { status: 'starting' }
  | { status: 'started' }
  | { status: 'failed'; error: unknown; retry: () => void };

/** Starts the app on mount; a failed start is logged and reported with a `retry` that starts it again. */
export function useAppStarted(): AppStart {
  const [start, setStart] = useState<AppStart>({ status: 'starting' });
  useEffect(() => {
    let cancelled = false;
    const attempt = () => {
      startApp()
        .then(() => {
          if (!cancelled) setStart({ status: 'started' });
        })
        .catch((e: unknown) => {
          console.error('[startup] start failed', e);
          if (cancelled) return;
          const retry = () => {
            setStart({ status: 'starting' });
            attempt();
          };
          setStart({ status: 'failed', error: e, retry });
        });
    };
    attempt();
    return () => {
      cancelled = true;
    };
  }, []);
  return start;
}

/**
 * The running theme (Kotlin `RootViewModel.start`): the saved one, else the system's (first read during the app
 * start, so the first frame after the splash screen has it); reloaded when the system theme changes. Also puts the stored start day of the month into the app context. Returns the theme and whether the
 * system is dark (for "follow the system" themes).
 */
export function useAppTheme(): { theme: Theme; systemDark: boolean } {
  const systemDark = useColorScheme() === 'dark';
  const theme = useAppContext((s) => s.theme);
  useEffect(() => {
    // the app start read it for this system theme already
    if (systemDark === themeLoadedFor) return;
    loadTheme(systemDark).catch((e: unknown) => console.warn('[startup] theme load failed', e));
  }, [systemDark]);
  return { theme, systemDark };
}

/** The system theme the running theme was last read for (null: not read yet). */
let themeLoadedFor: boolean | null = null;

async function loadTheme(systemDark: boolean): Promise<void> {
  const saved = await queryScalar<string>('SELECT theme FROM settings LIMIT 1');
  const theme = (saved != null && (Object.values(Theme) as string[]).includes(saved) ? saved : null) as Theme | null;
  setTheme(theme ?? (systemDark ? Theme.DARK : Theme.LIGHT));
  initStartDayOfMonth();
  themeLoadedFor = systemDark;
}
