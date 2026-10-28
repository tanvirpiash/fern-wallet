import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { LocalDate } from '@js-joda/core';
import { pickDate } from '@fern/core/time/pickers';
import { DateTimeDialogs } from '@fern/fern/ui/dateTimeDialogs';
import { AppLockGate } from './AppLockGate';
import { AppLockedScreen } from './AppLockedScreen';
import { unlockApp, useAppLock } from './appLock';
import { appStateStub } from '../../../test/stubs/react-native';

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
    appStateStub.emit('change', 'active');
    prefs.clear();
    useAppLock.setState({ locked: false, covered: false });
    auth.level = () => Promise.resolve(3);
    auth.authenticate.mockClear();
  });
  afterEach(unmountGate);

  it('draws a plain cover over the app while it is away with the lock on (nothing of the screen shows)', async () => {
    await mountGate();
    const coverCount = () =>
      renderer!.root.findAll(
        (n) => typeof n.type === 'string' && n.props.importantForAccessibility === 'no-hide-descendants',
      ).length;
    expect(coverCount()).toBe(0);
    await act(async () => useAppLock.setState({ covered: true }));
    expect(coverCount()).toBe(1);
    await act(async () => useAppLock.setState({ covered: false }));
    expect(coverCount()).toBe(0);
  });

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

  it('hides an open date / time dialog while locked; it comes back after unlocking (root layout: inside the gate)', async () => {
    // the dialog host sat outside the gate: its dialog stayed usable over the lock screen
    const dialogs = () => renderer!.root.findAll((n) => n.type === ('DatePickerDialog' as never));
    await act(async () => {
      renderer = create(
        <AppLockGate>
          <DateTimeDialogs />
        </AppLockGate>,
      );
    });
    let picked!: Promise<LocalDate | null>;
    await act(async () => {
      picked = pickDate({ initial: LocalDate.of(2026, 1, 1) });
    });
    expect(dialogs()).toHaveLength(1);
    await act(async () => useAppLock.setState({ locked: true }));
    expect(dialogs()).toHaveLength(0);
    await act(async () => unlockApp());
    expect(dialogs()).toHaveLength(1);
    await act(async () => dialogs()[0]!.props.onDismissRequest());
    expect(await picked).toBeNull();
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

  it('coming back to the locked app prompts again (once); cancelling never loops', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    await mountGate();
    expect(auth.authenticate).toHaveBeenCalledTimes(1); // cancelled

    await act(async () => {
      appStateStub.emit('change', 'background');
      appStateStub.emit('change', 'active');
    });
    expect(auth.authenticate).toHaveBeenCalledTimes(2); // cancelled again: no new prompt by itself
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
    expect(auth.authenticate).toHaveBeenCalledTimes(2);
    expect(useAppLock.getState().locked).toBe(true);
  });

  it("the prompt's PIN / pattern screen (the app goes to the background) does not prompt again on return", async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    let answer!: (result: { success: boolean; error?: string }) => void;
    auth.authenticate.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await mountGate();
    expect(auth.authenticate).toHaveBeenCalledTimes(1);
    await act(async () => {
      appStateStub.emit('change', 'background'); // the device-credential activity
      appStateStub.emit('change', 'active'); // back from it (cancelled)
    });
    await act(async () => answer({ success: false, error: 'user_cancel' }));
    expect(auth.authenticate).toHaveBeenCalledTimes(1);
    // "Unlock" while a prompt is open joins it
    auth.authenticate.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await act(async () => {
      renderer!.root.findByProps({ label: 'Unlock' }).props.onPress();
      renderer!.root.findByProps({ label: 'Unlock' }).props.onPress();
    });
    expect(auth.authenticate).toHaveBeenCalledTimes(2);
    await act(async () => answer({ success: true }));
    expect(useAppLock.getState().locked).toBe(false);
  });

  it('locked while away: the prompt shows when the app is back in the foreground, once', async () => {
    prefs.setBoolean(PrefKey.lockApp, true);
    appStateStub.emit('change', 'background');
    await mountGate(); // started in the background (e.g. by a deep link)
    expect(auth.authenticate).not.toHaveBeenCalled();
    await act(async () => appStateStub.emit('change', 'active'));
    expect(auth.authenticate).toHaveBeenCalledTimes(1);
    await unmountGate();

    // unlocked app, locked by the inactivity rule as it comes back (`followAppLock`): one prompt
    await mountGate();
    await act(async () => unlockApp());
    auth.authenticate.mockClear();
    await act(async () => {
      appStateStub.emit('change', 'background');
      useAppLock.setState({ locked: true });
      appStateStub.emit('change', 'active');
    });
    expect(auth.authenticate).toHaveBeenCalledTimes(1);
  });
});
