/**
 * Where the user is in onboarding (Kotlin `OnboardingState` + `OnboardingRouter`'s step state). A module store, so
 * the import screen (pushed on top of onboarding) can hand back: "skip" and a successful import go on to the
 * currency step.
 *
 * A fresh setup (start fresh / import skipped → currency → accounts → categories) keeps its step in the settings
 * (`PrefKey.onboardingStep`), so a restart resumes it: its accounts must not make it look like an imported wallet
 * (which finishes onboarding right after the currency step). Fern only: Kotlin restarted at login and then skipped
 * the categories step.
 */
import { create } from 'zustand';
import { type CurrencyInfo, defaultCurrency } from '@fern/core/money/currency';
import { PrefKey, prefs } from '@fern/core/storage/prefs';

export enum OnboardingStep {
  SPLASH = 'SPLASH',
  LOGIN = 'LOGIN',
  CHOOSE_PATH = 'CHOOSE_PATH',
  CURRENCY = 'CURRENCY',
  ACCOUNTS = 'ACCOUNTS',
  CATEGORIES = 'CATEGORIES',
}

export interface OnboardingFlow {
  readonly step: OnboardingStep;
  /** the base currency (preselected on the currency step) */
  readonly currency: CurrencyInfo;
  /** the last "logged in?" check (Kotlin `isLoginCache`): there were accounts when the currency was set */
  readonly isLogin: boolean;
}

function initialFlow(): OnboardingFlow {
  return { step: OnboardingStep.SPLASH, currency: defaultCurrency(), isLogin: false };
}

export const useOnboardingFlow = create<OnboardingFlow>(initialFlow);

export function setOnboardingStep(step: OnboardingStep): void {
  useOnboardingFlow.setState({ step });
}

const FRESH_STEPS: readonly string[] = [OnboardingStep.CURRENCY, OnboardingStep.ACCOUNTS, OnboardingStep.CATEGORIES];

/** The step of the fresh setup in progress (also after a restart), null = none. */
export function freshSetupStep(): OnboardingStep | null {
  const step = prefs.getString(PrefKey.onboardingStep, null);
  return step != null && FRESH_STEPS.includes(step) ? (step as OnboardingStep) : null;
}

/** Goes to a step of the fresh setup and remembers it (null: the fresh setup ended, nothing to resume). */
export function setFreshSetupStep(step: OnboardingStep | null): void {
  prefs.setString(PrefKey.onboardingStep, step);
  if (step != null) setOnboardingStep(step);
}

/** A step change inside onboarding: a fresh setup in progress remembers it. */
function moveTo(step: OnboardingStep): void {
  if (freshSetupStep() != null) setFreshSetupStep(step);
  else setOnboardingStep(step);
}

/** Back to the start (splash), e.g. when onboarding is shown again after it was completed. */
export function resetOnboardingFlow(): void {
  useOnboardingFlow.setState(initialFlow());
}

/** Import screen opened from onboarding: "Skip" (nothing imported: a fresh setup). */
export function importSkip(): void {
  setFreshSetupStep(OnboardingStep.CURRENCY);
}

/**
 * Import screen opened from onboarding: "Finish" (`success` = some transactions were imported). An imported wallet
 * is no fresh setup: the currency step completes onboarding.
 */
export function importFinished(success: boolean): void {
  if (!success) return;
  setFreshSetupStep(null);
  setOnboardingStep(OnboardingStep.CURRENCY);
}

/**
 * Kotlin `OnboardingRouter.initBackHandling`: what back does on each step. `true` = handled; `false` lets the app
 * go back (on the login step: leave the app). `onLogout` runs for a "logged in" user on the currency step.
 */
export function onboardingBack(onLogout: () => void): boolean {
  const { step, isLogin } = useOnboardingFlow.getState();
  switch (step) {
    case OnboardingStep.SPLASH:
      // do nothing, consume back
      return true;
    case OnboardingStep.LOGIN:
      // let the user exit the app
      return false;
    case OnboardingStep.CHOOSE_PATH:
      setOnboardingStep(OnboardingStep.LOGIN);
      return true;
    case OnboardingStep.CURRENCY:
      if (isLogin) {
        // user with an existing wallet
        onLogout();
      } else {
        // fresh user: no fresh setup in progress any more (another path can be chosen)
        setFreshSetupStep(null);
        setOnboardingStep(OnboardingStep.CHOOSE_PATH);
      }
      return true;
    case OnboardingStep.ACCOUNTS:
      moveTo(OnboardingStep.CURRENCY);
      return true;
    case OnboardingStep.CATEGORIES:
      moveTo(OnboardingStep.ACCOUNTS);
      return true;
  }
}
