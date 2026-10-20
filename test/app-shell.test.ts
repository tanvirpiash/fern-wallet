import { describe, expect, it } from 'vitest';
import { startHref } from '@ivy/core/appGate';
import { redirectSystemPath } from '../src/app/+native-intent';

describe('app shell', () => {
  it('starts at the disclaimer, then onboarding, then Main', () => {
    expect(startHref({ disclaimerAccepted: false, onboardingCompleted: false })).toBe('/disclaimer');
    expect(startHref({ disclaimerAccepted: false, onboardingCompleted: true })).toBe('/disclaimer');
    expect(startHref({ disclaimerAccepted: true, onboardingCompleted: false })).toBe('/onboarding');
    expect(startHref({ disclaimerAccepted: true, onboardingCompleted: true })).toBe('/main');
  });

  it('maps system links to routes', () => {
    const go = (path: string) => redirectSystemPath({ path, initial: true });
    expect(go('fernwallet://add-transaction?add_transaction_type_extra=EXPENSE')).toBe(
      '/edit-transaction?type=EXPENSE',
    );
    expect(go('/add-transaction?add_transaction_type_extra=INCOME')).toBe('/edit-transaction?type=INCOME');
    expect(go('fernwallet://add-transaction?add_transaction_type_extra=NOPE')).toBe('/');
    expect(go('fernwallet://root')).toBe('/');
    expect(go('fernwallet://')).toBe('/');
    expect(go('/settings')).toBe('/settings');
  });
});
