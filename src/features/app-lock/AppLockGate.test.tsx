import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { AppLockGate } from './AppLockGate';
import { AppLockedScreen } from './AppLockedScreen';
import { unlockApp, useAppLock } from './appLock';

// By default a device with a fingerprint whose prompt is cancelled: the lock screen stays.
const auth = vi.hoisted(() => ({
  level: (): Promise<number> => Promise.resolve(3),
  authenticate: vi.fn((): Promise<{ success: boolean; error?: string }> =>
    Promise.resolve({ success: false, error: 'user_cancel' }),
  ),
}));
vi.mock('expo-local-authentication', async (importOriginal) => {
  const original = await importOriginal<typeof import('expo-local-authentication')>();
  return {
    ...original,
    getEnrolledLevelAsync: () => auth.level(),
    authenticateAsync: () => auth.authenticate(),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function mountGate(): Promise<void> {
  await act(async () => {
    renderer = create(
      <AppLockGate>
        <Text>content</Text>
      </AppLockGate>,
    );
  });
}

async function unmountGate(): Promise<void> {
  await act(async () => renderer?.unmount());
  renderer = null;
}

describe('AppLockGate', () => {
  beforeEach(() => {
    prefs.clear();
    useAppLock.setState({ locked: false });
    auth.level = () => Promise.resolve(3);
    auth.authenticate.mockClear();
  });
  afterEach(unmountGate);

  it('locks again when the UI is mounted again (app reopened from Recents, process kept)', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    await mountGate();
    expect(useAppLock.getState().locked).toBe(true);

    await act(async () => unlockApp());
    expect(useAppLock.getState().locked).toBe(false);
    await unmountGate();

    await mountGate();
    expect(useAppLock.getState().locked).toBe(true);
  });

  it('stays unlocked when the lock is off', async () => {
    await mountGate();
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('covers the screens while locked: a deep link opens its screen underneath, hidden', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    await mountGate();
    expect(renderer!.root.findAllByType(AppLockedScreen)).toHaveLength(1);
    const content = renderer!.root.findByProps({ children: 'content' }).parent!.parent!;
    expect(content.props.importantForAccessibility).toBe('no-hide-descendants');
    await act(async () =>
      renderer!.update(
        <AppLockGate>
          <Text>deep link screen</Text>
        </AppLockGate>,
      ),
    );
    expect(useAppLock.getState().locked).toBe(true);
    expect(renderer!.root.findAllByType(AppLockedScreen)).toHaveLength(1);
  });

  it('prompts once when shown; a device without a screen lock just unlocks', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    await mountGate();
    expect(auth.authenticate).toHaveBeenCalledTimes(1);
    await unmountGate();

    auth.level = () => Promise.resolve(0);
    await mountGate();
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('a prompt that fails to open (no activity yet, internal error) keeps the lock screen, no crash', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    auth.authenticate.mockRejectedValueOnce(new Error('Current activity is no longer available'));
    await mountGate();
    expect(useAppLock.getState().locked).toBe(true);

    auth.level = () => Promise.reject(new Error('module unavailable'));
    auth.authenticate.mockRejectedValueOnce(new Error('Canceled authentication due to an internal error'));
    await act(async () => renderer!.root.findByProps({ label: 'Unlock' }).props.onPress());
    expect(useAppLock.getState().locked).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
