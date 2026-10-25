import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { AppLockGate } from './AppLockGate';
import { unlockApp, useAppLock } from './appLock';

// A device with a fingerprint whose prompt is cancelled: the lock screen stays.
vi.mock('expo-local-authentication', async (importOriginal) => {
  const original = await importOriginal<typeof import('expo-local-authentication')>();
  return {
    ...original,
    getEnrolledLevelAsync: () => Promise.resolve(original.SecurityLevel.BIOMETRIC_STRONG),
    authenticateAsync: () => Promise.resolve({ success: false, error: 'user_cancel' }),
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
});
