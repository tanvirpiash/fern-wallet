/**
 * Onboarding screen state: the step (shared with the import screen, `onboardingFlow`), the base currency, the
 * accounts with balances and the categories created so far (Query, refetched on every write), the suggestions; the
 * step actions and the back handling (Kotlin `OnboardingViewModel` + `OnboardingRouter`).
 */
import { useQueryClient } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { Category } from '@fern/features/categories/data/categories';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import type { Account } from '@fern/features/accounts/data/accounts';
import { useBackHandler } from '@fern/navigation/routing';
import { Routes } from '@fern/navigation/Screens';
import {
  accountSuggestions,
  categorySuggestions,
  completeOnboarding,
  createAccount,
  createCategory,
  editAccount,
  editCategory,
  hasAccounts,
  initSettings,
  loadAccountsWithBalance,
  loadCategories,
  logout,
  preloadAccounts,
  preloadCategories,
  updateBaseCurrency,
  type CreateAccountData,
  type CreateCategoryData,
} from '../logic/onboarding';
import {
  freshSetupStep,
  onboardingBack,
  OnboardingStep,
  resetOnboardingFlow,
  setFreshSetupStep,
  setOnboardingStep,
  useOnboardingFlow,
} from '../logic/onboardingFlow';
import { type CurrencyInfo, currencyInfo, defaultCurrency } from '@fern/core/money/currency';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import { actionFailed, runAction } from '@fern/core/failures';

const SPLASH_MS = 1000;

const ACCOUNTS_QUERY = {
  queryKey: ['onboarding', 'accountsWithBalance'],
  meta: { tables: [ACCOUNTS_TABLE, TRANSACTIONS_TABLE] },
  queryFn: loadAccountsWithBalance,
} as const;

const CATEGORIES_QUERY = {
  queryKey: ['onboarding', 'categories'],
  meta: { tables: [CATEGORIES_TABLE] },
  queryFn: loadCategories,
} as const;

const logFailure =
  (what: string) =>
  (e: unknown): void =>
    console.error(`[onboarding] ${what} failed`, e);

const baseCurrencyCode = (): string => useOnboardingFlow.getState().currency.code;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One step action at a time: a double tap on Skip / Finish / a currency ran the step twice (Cash + Bank or the
 * default categories created twice). Taps while one runs are ignored; failures are logged and shown.
 */
function useStepAction(): (what: string, action: () => Promise<void>) => void {
  const running = useRef(false);
  return useCallback((what, action) => {
    if (running.current) return;
    running.current = true;
    action()
      .catch(actionFailed(`onboarding ${what}`))
      .finally(() => {
        running.current = false;
      });
  }, []);
}

export function useOnboardingScreen() {
  const queryClient = useQueryClient();
  // a new onboarding starts at the splash, before its first render (the step survives only while the screen is
  // mounted, e.g. under Import); idempotent
  useState(resetOnboardingFlow);
  const { step, currency } = useOnboardingFlow();
  const isSystemDarkMode = useColorScheme() === 'dark';
  const darkMode = useRef(isSystemDarkMode);
  useEffect(() => {
    darkMode.current = isSystemDarkMode;
  }, [isSystemDarkMode]);
  /** Kotlin registers the back handler once the settings row exists */
  const backHandling = useRef(false);
  const [accountSuggestionList, setAccountSuggestions] = useState<readonly CreateAccountData[]>([]);
  const [categorySuggestionList, setCategorySuggestions] = useState<readonly CreateCategoryData[]>([]);
  const stepAction = useStepAction();

  const accounts = useScreenQuery({ ...ACCOUNTS_QUERY, enabled: step === OnboardingStep.ACCOUNTS }).data ?? [];
  const categories = useScreenQuery({ ...CATEGORIES_QUERY, enabled: step === OnboardingStep.CATEGORIES }).data ?? [];

  /** The accounts step's data: the accounts (loaded first, like Kotlin) and the suggestions. */
  const loadAccountsStep = useCallback(
    async (baseCurrency: string): Promise<void> => {
      await queryClient.fetchQuery(ACCOUNTS_QUERY);
      setAccountSuggestions(await accountSuggestions(baseCurrency));
    },
    [queryClient],
  );

  const loadCategoriesStep = useCallback(async (): Promise<void> => {
    await queryClient.fetchQuery(CATEGORIES_QUERY);
    setCategorySuggestions(await categorySuggestions());
  }, [queryClient]);

  /**
   * Kotlin `start`: the settings row (first start), then the splash for a second; then login, or the step of a fresh
   * setup that a restart interrupted (with the base currency it chose).
   */
  const start = useCallback(async (): Promise<void> => {
    const currency = defaultCurrency();
    useOnboardingFlow.setState({ currency });
    await initSettings(darkMode.current, currency.code);
    backHandling.current = true;
    if (useOnboardingFlow.getState().step !== OnboardingStep.SPLASH) return;
    await sleep(SPLASH_MS);
    const resume = freshSetupStep();
    if (resume == null) {
      setOnboardingStep(OnboardingStep.LOGIN);
      return;
    }
    const chosen = currencyInfo((await findSettings()).currency) ?? currency;
    useOnboardingFlow.setState({ currency: chosen, isLogin: false });
    if (resume === OnboardingStep.ACCOUNTS) await loadAccountsStep(chosen.code);
    if (resume === OnboardingStep.CATEGORIES) await loadCategoriesStep();
    setOnboardingStep(resume);
  }, [loadAccountsStep, loadCategoriesStep]);

  // Kotlin "on screen start": each time the screen is shown (also when coming back from Import)
  useFocusEffect(
    useCallback(() => {
      start().catch(logFailure('start'));
    }, [start]),
  );

  /** Back on the currency step of a user who already had accounts: wipe the data and start over at login. */
  const logoutAndRestart = (): void => {
    void (async () => {
      await logout();
      useOnboardingFlow.setState({ isLogin: false });
      void start().catch(logFailure('start'));
      setOnboardingStep(OnboardingStep.LOGIN);
    })().catch(actionFailed('onboarding logout'));
  };

  /** `true` = handled (Kotlin `nav.onBackPressed[screen]`). */
  const onBackPressed = (): boolean => (backHandling.current ? onboardingBack(logoutAndRestart) : false);
  useBackHandler(onBackPressed);

  const finish = async (baseCurrency: string | null): Promise<void> => {
    await completeOnboarding(baseCurrency);
    setFreshSetupStep(null);
    setOnboardingStep(OnboardingStep.SPLASH);
  };

  const routeToCategories = async (): Promise<void> => {
    await loadCategoriesStep();
    setFreshSetupStep(OnboardingStep.CATEGORIES);
  };

  const setBaseCurrency = async (baseCurrency: CurrencyInfo): Promise<void> => {
    await updateBaseCurrency(baseCurrency.code);
    useOnboardingFlow.setState({ currency: baseCurrency });
    // route to the accounts
    await loadAccountsStep(baseCurrency.code);
    // "logged in" = an imported / restored wallet; the accounts of a fresh setup (made before a restart, or before
    // going back to this step) don't count
    const isLogin = freshSetupStep() == null && (await hasAccounts());
    if (isLogin) setOnboardingStep(OnboardingStep.ACCOUNTS);
    else setFreshSetupStep(OnboardingStep.ACCOUNTS);

    useOnboardingFlow.setState({ isLogin });
    if (isLogin) await finish(baseCurrency.code);
  };

  return {
    step,
    currency,
    accounts,
    accountSuggestions: accountSuggestionList,
    categories,
    categorySuggestions: categorySuggestionList,

    /** the in-screen back / close buttons: the step's back handling, else go back */
    back: (): void => {
      if (!onBackPressed() && router.canGoBack()) router.back();
    },
    loginOfflineAccount: () => setOnboardingStep(OnboardingStep.CHOOSE_PATH),
    startImport: () => router.push(Routes.import.href({ launchedFromOnboarding: true })),
    startDriveRestore: () => router.push(Routes.driveBackup.href({ launchedFromOnboarding: true })),
    startFresh: () => setFreshSetupStep(OnboardingStep.CURRENCY),
    setBaseCurrency: (baseCurrency: CurrencyInfo) => stepAction('set currency', () => setBaseCurrency(baseCurrency)),

    createAccount: (data: CreateAccountData) => runAction('onboarding create account', createAccount(data)),
    editAccount: (account: Account, newBalance: number) =>
      runAction('onboarding edit account', editAccount(account, newBalance)),
    onAddAccountsDone: () => stepAction('accounts done', routeToCategories),
    onAddAccountsSkip: () =>
      stepAction('accounts skip', async () => {
        await routeToCategories();
        await preloadAccounts();
      }),

    createCategory: (data: CreateCategoryData) => runAction('onboarding create category', createCategory(data)),
    editCategory: (updatedCategory: Category) => runAction('onboarding edit category', editCategory(updatedCategory)),
    onAddCategoriesDone: () => stepAction('categories done', () => finish(baseCurrencyCode())),
    onAddCategoriesSkip: () =>
      stepAction('categories skip', async () => {
        await finish(baseCurrencyCode());
        await preloadCategories();
      }),
  };
}
