/**
 * Which part of the app is reachable: the disclaimer until it's accepted, then onboarding until it's completed, then
 * the app. The root layout's `Stack.Protected` guards read this store; it follows the stored flags, so whoever
 * writes them (disclaimer, onboarding, logout, backup import) moves the user on — no imperative navigation.
 */
import { create } from 'zustand';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { PrefKey, prefs } from '@fern/core/storage/prefs';

/** Data store key (same as the Kotlin app's `LocalLegalDataSource`). */
export const DISCLAIMER_ACCEPTED = 'disclaimer_accepted';

export interface AppGate {
  readonly disclaimerAccepted: boolean;
  readonly onboardingCompleted: boolean;
}

function readGate(): AppGate {
  return {
    disclaimerAccepted: appDataStore.get<boolean>(DISCLAIMER_ACCEPTED) === true,
    onboardingCompleted: prefs.getBoolean(PrefKey.onboardingCompleted, false),
  };
}

export const useAppGate = create<AppGate>(() => readGate());

let following = false;

/** Keeps the store in sync with the stored flags (once). */
export function followAppGate(): void {
  if (following) return;
  following = true;
  const refresh = () => {
    const next = readGate();
    const current = useAppGate.getState();
    if (
      next.disclaimerAccepted !== current.disclaimerAccepted ||
      next.onboardingCompleted !== current.onboardingCompleted
    ) {
      useAppGate.setState(next);
    }
  };
  refresh();
  prefs.subscribe(refresh);
  appDataStore.subscribe(refresh);
}

/** Where the app starts for `gate`. */
export function startHref(gate: AppGate): '/disclaimer' | '/onboarding' | '/main' {
  if (!gate.disclaimerAccepted) return '/disclaimer';
  if (!gate.onboardingCompleted) return '/onboarding';
  return '/main';
}
