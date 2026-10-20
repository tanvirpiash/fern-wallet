/**
 * Where the user is in onboarding (Kotlin `OnboardingState` + `OnboardingRouter`'s step state). A module store, so
 * the import screen (pushed on top of onboarding) can hand back: "skip" and a successful import go on to the
 * currency step.
 */
import { create } from 'zustand';
import { type CurrencyInfo, defaultCurrency } from '@ivy/core/money/currency';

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

/** Back to the start (splash), e.g. when onboarding is shown again after it was completed. */
export function resetOnboardingFlow(): void {
  useOnboardingFlow.setState(initialFlow());
}

/** Import screen opened from onboarding: "Skip". */
export function importSkip(): void {
  setOnboardingStep(OnboardingStep.CURRENCY);
}

/** Import screen opened from onboarding: "Finish" (`success` = some transactions were imported). */
export function importFinished(success: boolean): void {
  if (success) setOnboardingStep(OnboardingStep.CURRENCY);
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
        // fresh user
        setOnboardingStep(OnboardingStep.CHOOSE_PATH);
      }
      return true;
    case OnboardingStep.ACCOUNTS:
      setOnboardingStep(OnboardingStep.CURRENCY);
      return true;
    case OnboardingStep.CATEGORIES:
      setOnboardingStep(OnboardingStep.ACCOUNTS);
      return true;
  }
}
