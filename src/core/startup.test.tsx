import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { openAppDatabase } from '@fern/core/db/database';
import { REMINDER_REFRESH_TASK } from '@fern/features/reminder/reminderRefreshTask';
import { registeredTasksStub } from '../../test/stubs/expo-background-task';
import { scheduledStub } from '../../test/stubs/expo-notifications';
import { type AppStart, startApp, useAppStarted } from './startup';

vi.mock('@fern/core/db/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fern/core/db/database')>()),
  openAppDatabase: vi.fn(),
}));
vi.mock('@fern/core/background/legacyWorkCleanup', () => ({ cleanUpLegacyWork: () => Promise.resolve() }));

async function render(): Promise<{ current: () => AppStart }> {
  let latest!: AppStart;
  function Probe({ onRender }: { onRender: (start: AppStart) => void }): null {
    onRender(useAppStarted());
    return null;
  }
  await act(async () => {
    create(<Probe onRender={(start) => (latest = start)} />);
  });
  return { current: () => latest };
}

describe('useAppStarted', () => {
  it('reports a failed start and starts again on retry', async () => {
    const open = vi.mocked(openAppDatabase);
    open.mockRejectedValueOnce(new Error('disk I/O error'));
    open.mockResolvedValue(undefined as never);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const start = await render();
    const failed = start.current();
    expect(failed.status).toBe('failed');
    if (failed.status !== 'failed') return;
    expect((failed.error as Error).message).toBe('disk I/O error');

    await act(async () => failed.retry());

    expect(start.current().status).toBe('started');
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('starts once however often it is asked (UI mounted again after Recents): no second database open', async () => {
    const open = vi.mocked(openAppDatabase);
    await startApp();
    const calls = open.mock.calls.length;
    await Promise.all([startApp(), startApp()]);
    const start = await render();
    expect(start.current().status).toBe('started');
    expect(open).toHaveBeenCalledTimes(calls);
  });

  it('registers the daily reminder refresh (also before onboarding, reminders not scheduled yet)', async () => {
    await startApp();
    await vi.waitFor(() => expect(registeredTasksStub.has(REMINDER_REFRESH_TASK)).toBe(true));
    expect(scheduledStub.size).toBe(0);
  });
});

describe('app start: notification permission', () => {
  it('asks a user who finished onboarding without being asked (Kotlin upgrade) once, after unlocking', async () => {
    vi.resetModules(); // a new app process: `startApp` runs again
    const { PrefKey, prefs } = await import('@fern/core/storage/prefs');
    const { permissionStub } = await import('../../test/stubs/expo-notifications');
    prefs.clear();
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    prefs.setBoolean(PrefKey.lockApp, true);
    permissionStub.reset();
    permissionStub.status = 'undetermined';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unlockApp, useAppLock } = await import('@fern/features/app-lock/appLock');
    const fresh = await import('./startup');
    expect(useAppLock.getState().locked).toBe(true);

    await fresh.startApp();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(permissionStub.requests).toEqual([]); // not over the lock screen

    unlockApp();
    await vi.waitFor(() => expect(permissionStub.requests).toHaveLength(1));
    expect(prefs.getBoolean(PrefKey.notificationPermissionAsked, false)).toBe(true);
    warn.mockRestore();
  });
});
