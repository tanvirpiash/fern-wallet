import { QueryClientProvider } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { findAll as findAccounts, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { findAll as findCategories } from '@fern/features/categories/data/categories';
import { findAll as findSettings } from '@fern/features/settings/data/settings';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { routerStub } from '../../../../test/stubs/expo-router';
import { restoredFromOnboarding } from '@fern/features/drive-backup/hooks/useDriveBackupScreen';
import { importFinished, importSkip, OnboardingStep, useOnboardingFlow } from '../logic/onboardingFlow';
import { useOnboardingScreen } from './useOnboardingScreen';
import { currencyInfo, defaultCurrency } from '@fern/core/money/currency';

type Screen = ReturnType<typeof useOnboardingScreen>;

const EUR_RATES = JSON.stringify({ date: '2024-09-25', eur: { eur: 1, usd: 1.25 } });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function render(): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (screen: Screen) => void }): null {
    onRender(useOnboardingScreen());
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(screen) => (latest = screen)} />
      </QueryClientProvider>,
    );
  });
  return { current: () => latest };
}

async function untilStep(screen: { current: () => Screen }, step: OnboardingStep): Promise<void> {
  await vi.waitFor(() => expect(screen.current().step).toBe(step), { timeout: 3000 });
}

/** Runs an action and waits until the screen settles on `step`. */
async function run(screen: { current: () => Screen }, action: () => void, step: OnboardingStep): Promise<void> {
  await act(async () => action());
  await untilStep(screen, step);
}

describe('useOnboardingScreen', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    connectQueryInvalidation();
    queryClient.clear();
    prefs.clear();
    Storage.clearSync();
    routerStub.reset();
    useOnboardingFlow.setState({ step: OnboardingStep.CATEGORIES });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(EUR_RATES, { status: 200 })),
    );
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    closeInMemoryDatabase();
    vi.unstubAllGlobals();
  });

  it('starts over at the splash, creates the settings row, shows login after a second', async () => {
    const screen = await render();
    expect(screen.current().step).toBe(OnboardingStep.SPLASH);
    await untilStep(screen, OnboardingStep.LOGIN);
    expect(await findSettings()).toHaveLength(1);
    expect(screen.current().currency).toEqual(defaultCurrency());
  });

  it('fresh user: login → path → currency → accounts → categories → done', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);

    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    // back on "choose path" goes to login; on login it isn't handled (leaves the app)
    await run(screen, () => screen.current().back(), OnboardingStep.LOGIN);
    await run(screen, () => screen.current().back(), OnboardingStep.LOGIN);
    expect(routerStub.calls).toEqual([]);

    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await run(screen, () => screen.current().startFresh(), OnboardingStep.CURRENCY);
    await run(screen, () => screen.current().back(), OnboardingStep.CHOOSE_PATH);
    await run(screen, () => screen.current().startFresh(), OnboardingStep.CURRENCY);

    const eur = currencyInfo('EUR')!;
    await run(screen, () => screen.current().setBaseCurrency(eur), OnboardingStep.ACCOUNTS);
    expect((await findSettings())[0]?.currency).toBe('EUR');
    expect(screen.current().currency.code).toBe('EUR');
    expect(screen.current().accounts).toEqual([]);
    expect(screen.current().accountSuggestions.map((it) => [it.name, it.currency])).toEqual([
      ['Cash', 'EUR'],
      ['Bank', 'EUR'],
      ['Revolut', 'EUR'],
    ]);

    // a suggestion chip creates the account right away; the list follows the table
    await act(async () => screen.current().createAccount(screen.current().accountSuggestions[0]!));
    await vi.waitFor(() => expect(screen.current().accounts.map((it) => it.account.name)).toEqual(['Cash']));

    await run(screen, () => screen.current().onAddAccountsDone(), OnboardingStep.CATEGORIES);
    expect(screen.current().categories).toEqual([]);
    expect(screen.current().categorySuggestions.length).toBeGreaterThan(5);
    await act(async () => screen.current().createCategory(screen.current().categorySuggestions[0]!));
    await vi.waitFor(() => expect(screen.current().categories).toHaveLength(1));
    await run(screen, () => screen.current().back(), OnboardingStep.ACCOUNTS);
    await run(screen, () => screen.current().onAddAccountsDone(), OnboardingStep.CATEGORIES);

    await act(async () => screen.current().onAddCategoriesDone());
    await vi.waitFor(() => expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true));
    // no navigation call: the root layout's guard leaves onboarding
    expect(routerStub.calls).toEqual([]);
    await untilStep(screen, OnboardingStep.SPLASH);
  });

  it('import from onboarding: opens Import, its skip continues at the currency step', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await act(async () => screen.current().startImport());
    expect(routerStub.calls).toEqual(['push /import?launchedFromOnboarding=true']);
    await run(screen, () => importSkip(), OnboardingStep.CURRENCY);
  });

  it('restore from Google Drive: opens Drive backup; a restore with data continues at the currency step', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await act(async () => screen.current().startDriveRestore());
    expect(routerStub.calls).toEqual(['push /drive-backup?launchedFromOnboarding=true']);

    const nothing = {
      rowsFound: 0,
      transactionsImported: 0,
      accountsImported: 0,
      categoriesImported: 0,
      failedRows: [],
      duplicateRows: [],
    };
    // an empty backup: stay on the Drive screen
    await act(async () => restoredFromOnboarding(nothing));
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CHOOSE_PATH);
    expect(routerStub.calls).not.toContain('back');
    await run(screen, () => restoredFromOnboarding({ ...nothing, accountsImported: 2 }), OnboardingStep.CURRENCY);
    expect(routerStub.calls.at(-1)).toBe('back');
  });

  it('a user who already has accounts (imported) completes onboarding when setting the currency', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await saveAccounts([
      {
        name: 'Imported',
        currency: 'USD',
        color: 0,
        icon: null,
        orderNum: 0,
        includeInBalance: true,
        isSynced: false,
        isDeleted: false,
        id: '0a000000-0000-0000-0000-000000000001',
      },
    ]);
    await act(async () => screen.current().setBaseCurrency(currencyInfo('USD')!));
    await vi.waitFor(() => expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true));
    expect(useOnboardingFlow.getState().isLogin).toBe(true);
  });

  /** The app is killed and started again: a new onboarding screen on the same data and settings. */
  async function restart(): Promise<{ current: () => Screen }> {
    await act(async () => renderer?.unmount());
    queryClient.clear();
    return render();
  }

  it('a fresh setup interrupted on the accounts step resumes there after a restart (categories not skipped)', async () => {
    let screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await run(screen, () => screen.current().startFresh(), OnboardingStep.CURRENCY);
    await run(screen, () => screen.current().setBaseCurrency(currencyInfo('EUR')!), OnboardingStep.ACCOUNTS);
    await act(async () => screen.current().createAccount(screen.current().accountSuggestions[0]!));
    await vi.waitFor(async () => expect((await findAccounts()).map((it) => it.name)).toEqual(['Cash']));

    screen = await restart();
    await untilStep(screen, OnboardingStep.ACCOUNTS);
    expect(screen.current().currency.code).toBe('EUR');
    expect(screen.current().accounts.map((it) => it.account.name)).toEqual(['Cash']);
    expect(screen.current().accountSuggestions.map((it) => it.currency)).toEqual(['EUR', 'EUR', 'EUR']);
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(false);

    await run(screen, () => screen.current().onAddAccountsDone(), OnboardingStep.CATEGORIES);
    // interrupted again on the categories step
    screen = await restart();
    await untilStep(screen, OnboardingStep.CATEGORIES);
    expect(screen.current().categorySuggestions.length).toBeGreaterThan(5);
    await act(async () => screen.current().onAddCategoriesDone());
    await vi.waitFor(() => expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true));
    expect(prefs.has(PrefKey.onboardingStep)).toBe(false);
  });

  it('a fresh setup going back to the currency step with accounts made: the next currency goes on to accounts', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await run(screen, () => screen.current().startFresh(), OnboardingStep.CURRENCY);
    await run(screen, () => screen.current().setBaseCurrency(currencyInfo('USD')!), OnboardingStep.ACCOUNTS);
    await act(async () => screen.current().createAccount(screen.current().accountSuggestions[0]!));
    await vi.waitFor(async () => expect(await findAccounts()).toHaveLength(1));
    await run(screen, () => screen.current().back(), OnboardingStep.CURRENCY);
    await run(screen, () => screen.current().setBaseCurrency(currencyInfo('EUR')!), OnboardingStep.ACCOUNTS);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.current().step).toBe(OnboardingStep.ACCOUNTS);
    expect(useOnboardingFlow.getState().isLogin).toBe(false);
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(false);
  });

  it('left the fresh setup for an import: the imported wallet completes onboarding at the currency step', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    await run(screen, () => screen.current().startFresh(), OnboardingStep.CURRENCY);
    await run(screen, () => screen.current().back(), OnboardingStep.CHOOSE_PATH);
    await act(async () => screen.current().startImport());
    await saveAccounts([
      {
        name: 'Imported',
        currency: 'USD',
        color: 0,
        icon: null,
        orderNum: 0,
        includeInBalance: true,
        isSynced: false,
        isDeleted: false,
        id: '0a000000-0000-0000-0000-000000000002',
      },
    ]);
    await run(screen, () => importFinished(true), OnboardingStep.CURRENCY);
    await act(async () => screen.current().setBaseCurrency(currencyInfo('USD')!));
    await vi.waitFor(() => expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true));
    expect(useOnboardingFlow.getState().isLogin).toBe(true);
  });

  it('a restart before choosing a path starts at login', async () => {
    let screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().loginOfflineAccount(), OnboardingStep.CHOOSE_PATH);
    screen = await restart();
    await untilStep(screen, OnboardingStep.LOGIN);
  });

  it('skipping accounts and categories preloads the defaults', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    await run(screen, () => screen.current().setBaseCurrency(currencyInfo('USD')!), OnboardingStep.ACCOUNTS);
    await run(screen, () => screen.current().onAddAccountsSkip(), OnboardingStep.CATEGORIES);
    await vi.waitFor(async () => expect((await findAccounts()).map((it) => it.name)).toEqual(['Cash', 'Bank']));
    await act(async () => screen.current().onAddCategoriesSkip());
    await vi.waitFor(async () => expect((await findCategories()).length).toBeGreaterThan(5));
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true);
  });

  it('a double tap on Skip / Finish / a currency does not create the defaults twice', async () => {
    const screen = await render();
    await untilStep(screen, OnboardingStep.LOGIN);
    const usd = currencyInfo('USD')!;
    await act(async () => {
      screen.current().setBaseCurrency(usd);
      screen.current().setBaseCurrency(usd);
    });
    await untilStep(screen, OnboardingStep.ACCOUNTS);
    await act(async () => {
      screen.current().onAddAccountsSkip();
      screen.current().onAddAccountsSkip();
    });
    await untilStep(screen, OnboardingStep.CATEGORIES);
    await vi.waitFor(async () => expect((await findAccounts()).map((it) => it.name)).toEqual(['Cash', 'Bank']));
    await act(async () => {
      screen.current().onAddCategoriesSkip();
      screen.current().onAddCategoriesSkip();
    });
    await vi.waitFor(async () => expect((await findCategories()).length).toBeGreaterThan(5));
    await new Promise((resolve) => setTimeout(resolve, 50));
    const names = (await findCategories()).map((it) => it.name);
    expect(new Set(names).size).toBe(names.length);
    expect((await findAccounts()).map((it) => it.name)).toEqual(['Cash', 'Bank']);
  });
});
