import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { appStateStub } from '../../../test/stubs/react-native';

type AuthResult = { success: true } | { success: false; error: string };
const auth = vi.hoisted(() => ({
  level: 3,
  authenticate: vi.fn(async (_options?: unknown): Promise<{ success: boolean; error?: string }> => ({ success: true })),
}));
vi.mock('expo-local-authentication', async (importOriginal) => {
  const original = await importOriginal<typeof import('expo-local-authentication')>();
  return {
    ...original,
    getEnrolledLevelAsync: async () => auth.level,
    authenticateAsync: (options?: unknown) => auth.authenticate(options),
  };
});
const screenCapture = vi.hoisted(() => ({
  preventScreenCaptureAsync: vi.fn(async (_key?: string) => undefined),
  allowScreenCaptureAsync: vi.fn(async (_key?: string) => undefined),
}));
vi.mock('expo-screen-capture', () => screenCapture);

const { authenticateToUnlock, confirmEnableAppLock, followAppLock, lockIfEnabled, unlockApp, useAppLock } =
  await import('./appLock');

const T0 = Date.parse('2026-10-25T10:00:00Z');

/** Background for `seconds`, then back to the foreground. */
function backgroundFor(seconds: number): void {
  appStateStub.emit('change', 'background');
  vi.setSystemTime(Date.now() + seconds * 1000);
  appStateStub.emit('change', 'active');
}

describe('app lock', () => {
  beforeAll(() => followAppLock());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    appStateStub.emit('change', 'active');
    prefs.clear();
    useAppLock.setState({ locked: false });
    auth.level = 3;
    auth.authenticate.mockReset();
    auth.authenticate.mockResolvedValue({ success: true } satisfies AuthResult);
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    [59, false],
    [60, true],
    [61, true],
    [3600, true],
  ])('%i s in the background → locked: %s', (seconds, locked) => {
    prefs.setBoolean(PrefKey.lockApp, true);
    backgroundFor(seconds);
    expect(useAppLock.getState().locked).toBe(locked);
  });

  it('never locks while the lock is off', () => {
    backgroundFor(3600);
    expect(useAppLock.getState().locked).toBe(false);
    lockIfEnabled();
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('short trips to the background add nothing up (each one starts at 0)', () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    backgroundFor(40);
    backgroundFor(40);
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('stays unlocked when the device credential screen (app in the background) took over 60 s', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    lockIfEnabled();
    let finish!: (result: AuthResult) => void;
    auth.authenticate.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const unlocking = authenticateToUnlock();
    // the PIN / pattern screen is another activity: the app goes to the background meanwhile
    appStateStub.emit('change', 'background');
    vi.setSystemTime(Date.now() + 90_000);
    finish({ success: true });
    await unlocking;
    appStateStub.emit('change', 'active');
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('a failed / cancelled prompt keeps the app locked', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    lockIfEnabled();
    auth.authenticate.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await authenticateToUnlock();
    auth.authenticate.mockResolvedValueOnce({ success: false, error: 'lockout' });
    await authenticateToUnlock();
    expect(useAppLock.getState().locked).toBe(true);
    await authenticateToUnlock();
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('hides the window (Recents preview, screenshots) when it loses focus, only while the lock is on', () => {
    appStateStub.emit('blur');
    expect(screenCapture.preventScreenCaptureAsync).not.toHaveBeenCalled();
    prefs.setBoolean(PrefKey.lockApp, true);
    appStateStub.emit('blur');
    expect(screenCapture.preventScreenCaptureAsync).toHaveBeenCalledWith('app-lock');
    appStateStub.emit('focus');
    expect(screenCapture.allowScreenCaptureAsync).toHaveBeenCalledWith('app-lock');
  });

  it('turning the lock on: confirmed / cancelled / a device without a screen lock', async () => {
    expect(await confirmEnableAppLock()).toBe('confirmed');
    auth.authenticate.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    expect(await confirmEnableAppLock()).toBe('cancelled');
    auth.level = 0;
    expect(await confirmEnableAppLock()).toBe('no-device-lock');
    expect(auth.authenticate).toHaveBeenCalledTimes(2);
  });

  it('turning the lock on after a long PIN entry does not lock the app right away', async () => {
    let finish!: (result: AuthResult) => void;
    auth.authenticate.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const confirming = confirmEnableAppLock();
    await vi.waitFor(() => expect(auth.authenticate).toHaveBeenCalled());
    appStateStub.emit('change', 'background');
    vi.setSystemTime(Date.now() + 90_000);
    finish({ success: true });
    expect(await confirming).toBe('confirmed');
    prefs.setBoolean(PrefKey.lockApp, true);
    appStateStub.emit('change', 'active');
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('after "delete all data" the lock is off and a new start is not locked', () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    unlockApp();
    prefs.clear();
    lockIfEnabled();
    backgroundFor(120);
    expect(useAppLock.getState().locked).toBe(false);
  });
});
