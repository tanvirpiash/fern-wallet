/**
 * App start (UI process), run once by the root layout before the first screen renders:
 *  - app-wide followers: query invalidation on data / settings changes, the app gate, the app lock, reminder
 *    rescheduling;
 *  - one-time cleanup of the old WorkManager emulation's native registrations (background, failures only logged);
 *  - the database: opened (created / migrated) before anything reads it;
 *  - reminders scheduled (once onboarding is done) and their daily background refresh registered; the notification
 *    permission asked once for users who finished onboarding without being asked (Kotlin upgraders), after unlocking.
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
import { cleanUpLegacyWork } from '@fern/core/background/legacyWorkCleanup';
import { openAppDatabase, queryScalar } from '@fern/core/db/database';
import { connectQueryInvalidation } from '@fern/core/query';
import { followClockChanges } from '@fern/core/clockChanges';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { followAppLock, useAppLock } from '@fern/features/app-lock/appLock';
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
  cleanUpLegacyWork().catch((e: unknown) => console.warn('[startup] legacy work cleanup failed', e));
  await openAppDatabase();
  // the saved theme before the splash screen hides (the first frame would show the default light theme)
  await loadTheme(Appearance.getColorScheme() === 'dark').catch((e: unknown) =>
    console.warn('[startup] theme load failed', e),
  );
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
    loadTheme(systemDark).catch((e: unknown) => console.warn('[startup] theme load failed', e));
  }, [systemDark]);
  return { theme, systemDark };
}

async function loadTheme(systemDark: boolean): Promise<void> {
  const saved = await queryScalar<string>('SELECT theme FROM settings LIMIT 1');
  const theme = (saved != null && (Object.values(Theme) as string[]).includes(saved) ? saved : null) as Theme | null;
  setTheme(theme ?? (systemDark ? Theme.DARK : Theme.LIGHT));
  initStartDayOfMonth();
}
