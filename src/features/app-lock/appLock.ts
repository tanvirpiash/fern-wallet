/**
 * App lock (Settings → "Lock app"): the app starts locked and locks again after 60 s in the background; unlocking
 * asks for biometrics or the device credential. While the lock is on (user decisions 2026-10-26):
 * - the window is always secure: no Recents preview, no screenshots (set when it was about to leave was too late);
 * - leaving the app covers it at once (`covered`), so coming back never shows the last screen before the lock screen.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { t } from '@fern/core/i18n';
import { PrefKey, prefs } from '@fern/core/storage/prefs';

const INACTIVITY_LIMIT_MS = 60_000;
const SECURE_KEY = 'app-lock';

export function isAppLockEnabled(): boolean {
  return prefs.getBoolean(PrefKey.lockApp, false);
}

export const useAppLock = create<{ readonly locked: boolean; readonly covered: boolean }>(() => ({
  locked: isAppLockEnabled(),
  covered: false,
}));

/**
 * Marks the window secure while the lock is on, else clears it. Also called when the UI mounts again: a new activity
 * starts without the flag, and expo-screen-capture sets it only once per key.
 */
export function secureWindowIfLocked(): void {
  ScreenCapture.allowScreenCaptureAsync(SECURE_KEY)
    .then(() => (isAppLockEnabled() ? ScreenCapture.preventScreenCaptureAsync(SECURE_KEY) : undefined))
    .catch(() => undefined);
}

/**
 * When the app went to the background (epoch millis), null while in the foreground. A successful authentication
 * clears it: the device-credential screen (PIN / pattern) is another activity, so the app is "in the background"
 * while the user types it — a slow entry must not lock the app again right after it was unlocked.
 */
let backgroundSince: number | null = null;

/**
 * Kotlin locks every new activity (`RootViewModel.start`: `appLocked = appLockEnabled`). Here the JS state outlives
 * the activity (closing the app from Recents keeps the process), so the gate calls this whenever the UI mounts.
 */
export function lockIfEnabled(): void {
  if (isAppLockEnabled() && !useAppLock.getState().locked) useAppLock.setState({ locked: true });
}

export function unlockApp(): void {
  backgroundSince = null;
  useAppLock.setState({ locked: false });
}

/** Shows the system biometric / device-credential prompt; unlocks on success. */
export async function authenticateToUnlock(): Promise<void> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: t('authentication_required'),
    promptSubtitle: t('authentication_required_description'),
    biometricsSecurityLevel: 'weak',
    disableDeviceFallback: false,
    requireConfirmation: false,
  });
  if (result.success) unlockApp();
}

let unlockPrompt: Promise<void> | null = null;

/**
 * The lock screen's prompt, one at a time (a second call while one is open joins it): a device without a lock
 * screen (no PIN, pattern or biometrics) can't authenticate, so it just unlocks (Kotlin `osAuthentication`).
 */
export function promptUnlock(): Promise<void> {
  unlockPrompt ??= (async () => {
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => null);
      if (level === LocalAuthentication.SecurityLevel.NONE) unlockApp();
      else await authenticateToUnlock();
    } finally {
      unlockPrompt = null;
    }
  })();
  return unlockPrompt;
}

/** A prompt is open (the device-credential screen is another activity: the app is in the background meanwhile). */
export function isUnlockPromptOpen(): boolean {
  return unlockPrompt != null;
}

export type EnableLockResult = 'confirmed' | 'cancelled' | 'no-device-lock';

/**
 * Turning the lock on asks for the fingerprint (or the device PIN / pattern) first (user decision 2026-10-25; Kotlin
 * just saved the setting). A device without any screen lock can't lock the app: the lock screen would let everyone in.
 */
export async function confirmEnableAppLock(): Promise<EnableLockResult> {
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => null);
  if (level == null || level === LocalAuthentication.SecurityLevel.NONE) return 'no-device-lock';
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: t('lock_app_confirm_title'),
    promptSubtitle: t('lock_app_confirm_description'),
    biometricsSecurityLevel: 'weak',
    disableDeviceFallback: false,
    requireConfirmation: false,
  });
  if (!result.success) return 'cancelled';
  backgroundSince = null;
  return 'confirmed';
}

let following = false;

/** Locks after inactivity, covers the app while it is away and keeps the window secure while the lock is on (once). */
export function followAppLock(): void {
  if (following) return;
  following = true;
  secureWindowIfLocked();
  prefs.subscribe((key) => {
    if (key === PrefKey.lockApp || key === null) secureWindowIfLocked();
  });
  let last = AppState.currentState as string | null | undefined;
  AppState.addEventListener('change', (next) => {
    if (next === 'background' && last !== 'background') {
      backgroundSince = Date.now();
      if (isAppLockEnabled()) useAppLock.setState({ covered: true });
    }
    if (next === 'active' && last !== 'active') {
      const lock = isAppLockEnabled() && backgroundSince != null && Date.now() - backgroundSince >= INACTIVITY_LIMIT_MS;
      // one update: the cover goes away in the same frame the lock screen comes (or the app shows again)
      useAppLock.setState(lock ? { locked: true, covered: false } : { covered: false });
      backgroundSince = null;
    }
    last = next;
  });
}
