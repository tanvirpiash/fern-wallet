import Storage from 'expo-sqlite/kv-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { findAll as findAccounts } from '@fern/features/accounts/data/accounts';
import { findAll as findCategories } from '@fern/features/categories/data/categories';
import { findAllRates } from '@fern/features/exchange-rates/data/exchangeRates';
import { findAll as findSettings, findFirst, Theme } from '@fern/features/settings/data/settings';
import { ARGB_GREEN } from '@fern/core/colors';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { permissionStub, scheduledStub } from '../../../../test/stubs/expo-notifications';
import {
  accountSuggestions,
  categorySuggestions,
  completeOnboarding,
  createAccount,
  createCategory,
  editAccount,
  hasAccounts,
  initSettings,
  loadAccountsWithBalance,
  loadCategories,
  preloadAccounts,
  preloadCategories,
  updateBaseCurrency,
} from './onboarding';
import {
  importFinished,
  importSkip,
  onboardingBack,
  OnboardingStep,
  resetOnboardingFlow,
  setOnboardingStep,
  useOnboardingFlow,
} from './onboardingFlow';

const EUR_RATES = JSON.stringify({ date: '2024-09-25', eur: { eur: 1, usd: 1.25, bgn: 2 } });

describe('onboarding logic', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    prefs.clear();
    scheduledStub.clear();
    permissionStub.reset();
    Storage.clearSync();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(EUR_RATES, { status: 200 })),
    );
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.unstubAllGlobals();
  });

  it('first start: creates the settings row (system theme, default currency, no name, buffer 1000)', async () => {
    await initSettings(true, 'BGN');
    expect(await findSettings()).toEqual([
      expect.objectContaining({
        theme: Theme.DARK,
        currency: 'BGN',
        name: '',
        bufferAmount: 1000,
        isSynced: false,
        isDeleted: false,
      }),
    ]);
  });

  it('keeps an existing settings row', async () => {
    await initSettings(false, 'USD');
    await initSettings(true, 'EUR');
    const settings = await findSettings();
    expect(settings).toHaveLength(1);
    expect(settings[0]).toMatchObject({ theme: Theme.LIGHT, currency: 'USD' });
  });

  it('sets the base currency', async () => {
    await initSettings(false, 'USD');
    await updateBaseCurrency('EUR');
    expect((await findFirst()).currency).toBe('EUR');
  });

  it('suggests cash, bank and Revolut in the base currency, and the default categories', async () => {
    const accounts = await accountSuggestions('EUR');
    expect(accounts.map((it) => [it.name, it.currency, it.icon])).toEqual([
      ['Cash', 'EUR', 'cash'],
      ['Bank', 'EUR', 'bank'],
      ['Revolut', 'EUR', 'revolut'],
    ]);
    const categories = await categorySuggestions();
    expect(categories.length).toBeGreaterThan(5);
    expect(categories.map((it) => it.name)).toContain('Car');
  });

  it('creates and edits accounts (with balance) and categories through the legacy creators', async () => {
    await initSettings(false, 'USD');
    expect(await hasAccounts()).toBe(false);
    const cash = (await accountSuggestions('USD'))[0]!;
    await createAccount({ ...cash, balance: 50 });
    expect(await hasAccounts()).toBe(true);

    let accounts = await loadAccountsWithBalance();
    expect(accounts.map((it) => [it.account.name, it.account.currency, it.account.color, it.balance])).toEqual([
      ['Cash', 'USD', ARGB_GREEN, 50],
    ]);
    await editAccount({ ...accounts[0]!.account, name: 'Wallet' }, 20);
    accounts = await loadAccountsWithBalance();
    expect(accounts.map((it) => [it.account.name, it.balance])).toEqual([['Wallet', 20]]);

    const food = (await categorySuggestions())[0]!;
    await createCategory(food);
    expect((await loadCategories()).map((it) => it.name)).toEqual([food.name]);
  });

  it('skip creates the preloaded accounts / categories', async () => {
    await initSettings(false, 'USD');
    await preloadAccounts();
    expect((await findAccounts()).map((it) => [it.name, it.icon])).toEqual([
      ['Cash', 'cash'],
      ['Bank', 'bank'],
    ]);
    await preloadCategories();
    expect((await findCategories()).length).toBeGreaterThan(5);
  });

  it('completing marks onboarding done, schedules the reminder and syncs the rates', async () => {
    await initSettings(false, 'USD');
    await completeOnboarding('EUR');
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true);
    expect((await findAllRates()).every((it) => it.baseCurrency === 'EUR')).toBe(true);
    expect((await findAllRates()).length).toBe(3);
    await vi.waitFor(() => expect(scheduledStub.size).toBeGreaterThan(0));
  });

  it('completing asks for the notification permission (Android 13+ starts without it)', async () => {
    permissionStub.status = 'undetermined';
    await initSettings(false, 'USD');
    await completeOnboarding('EUR');
    await vi.waitFor(() => expect(permissionStub.requests).toHaveLength(1));
    expect(permissionStub.status).toBe('granted');
  });

  it('a failing rates sync still completes onboarding', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await completeOnboarding('USD');
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true);
  });
});

describe('onboarding flow', () => {
  beforeEach(() => resetOnboardingFlow());

  it('starts at the splash', () => {
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.SPLASH);
  });

  it.each([
    [OnboardingStep.SPLASH, true, OnboardingStep.SPLASH],
    [OnboardingStep.LOGIN, false, OnboardingStep.LOGIN],
    [OnboardingStep.CHOOSE_PATH, true, OnboardingStep.LOGIN],
    [OnboardingStep.CURRENCY, true, OnboardingStep.CHOOSE_PATH],
    [OnboardingStep.ACCOUNTS, true, OnboardingStep.CURRENCY],
    [OnboardingStep.CATEGORIES, true, OnboardingStep.ACCOUNTS],
  ])('back on %s: handled = %s, then %s', (step, handled, next) => {
    const onLogout = vi.fn();
    setOnboardingStep(step);
    expect(onboardingBack(onLogout)).toBe(handled);
    expect(useOnboardingFlow.getState().step).toBe(next);
    expect(onLogout).not.toHaveBeenCalled();
  });

  it('back on the currency step of a user who had accounts logs out', () => {
    const onLogout = vi.fn();
    useOnboardingFlow.setState({ step: OnboardingStep.CURRENCY, isLogin: true });
    expect(onboardingBack(onLogout)).toBe(true);
    expect(onLogout).toHaveBeenCalledOnce();
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
  });

  it('import hand-off: skip and a successful import go to the currency step, a failed one stays', () => {
    setOnboardingStep(OnboardingStep.CHOOSE_PATH);
    importFinished(false);
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CHOOSE_PATH);
    importFinished(true);
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
    setOnboardingStep(OnboardingStep.CHOOSE_PATH);
    importSkip();
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
  });
});
