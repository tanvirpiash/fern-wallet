import { describe, expect, it } from 'vitest';
import { DISCLAIMER_ACCEPTED, followAppGate, startHref, useAppGate } from '@fern/core/appGate';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { logout } from '@fern/features/settings/logic/logout';
import { closeInMemoryDatabase, openInMemoryDatabase } from './db/inMemoryDb';
import { redirectSystemPath } from '../src/app/+native-intent';

describe('app shell', () => {
  it('starts at the disclaimer, then onboarding, then Main', () => {
    expect(startHref({ disclaimerAccepted: false, onboardingCompleted: false })).toBe('/disclaimer');
    expect(startHref({ disclaimerAccepted: false, onboardingCompleted: true })).toBe('/disclaimer');
    expect(startHref({ disclaimerAccepted: true, onboardingCompleted: false })).toBe('/onboarding');
    expect(startHref({ disclaimerAccepted: true, onboardingCompleted: true })).toBe('/main');
  });

  it('the gate follows the stored flags while the app runs (accept, complete, delete all data)', async () => {
    await openInMemoryDatabase();
    prefs.clear();
    appDataStore.replace({});
    followAppGate();
    const href = () => startHref(useAppGate.getState());
    expect(href()).toBe('/disclaimer');
    appDataStore.update({ [DISCLAIMER_ACCEPTED]: true });
    expect(href()).toBe('/onboarding');
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    expect(href()).toBe('/main');
    // other settings don't touch the gate
    prefs.setBoolean(PrefKey.hideCurrentBalance, true);
    expect(href()).toBe('/main');
    await logout();
    expect(href()).toBe('/disclaimer');
    expect(useAppGate.getState()).toEqual({ disclaimerAccepted: false, onboardingCompleted: false });
    closeInMemoryDatabase();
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
    // anything else (it could come from any app) or a malformed link goes to the start, never crashes
    expect(go('/settings')).toBe('/');
    expect(go('fernwallet://edit-transaction')).toBe('/');
    expect(go('fernwallet://edit-planned?amount=abc')).toBe('/');
    expect(go('fernwallet://add-transaction?add_transaction_type_extra=%E0')).toBe('/');
    expect(go('fernwallet://showcase')).toBe(__DEV__ ? '/showcase' : '/');
  });
});
