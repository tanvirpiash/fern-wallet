// UI: Fresh UI (Fern). Kotlin `OnboardingScreen(screen)` contract: `start(screen, isSystemInDarkTheme())` on screen
// start, `state` selects the step, every action is an `OnboardingEvent`. The hardware back asks
// `viewModel.onBackPressed()`; the in-screen back/close buttons do the same (Kotlin `nav.onBackPressed()`). The layout is
// the new design.
import * as Effect from 'effect/Effect';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { isSystemInDarkTheme } from '@ivy/compose/platform';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
import { useFern } from '@ivy/fern/ui';
import { useBackHandler } from '@ivy/navigation/routing';
import { OnboardingEvent } from '@ivy/onboarding/OnboardingEvent';
import { OnboardingState } from '@ivy/onboarding/OnboardingState';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { AccountsStep } from './steps/AccountsStep';
import { CategoriesStep } from './steps/CategoriesStep';
import { ChoosePathStep } from './steps/ChoosePathStep';
import { CurrencyStep } from './steps/CurrencyStep';
import { SplashLoginStep } from './steps/SplashLoginStep';

/**
 * NOTE(port): Kotlin `BoxWithConstraintsScope.OnboardingScreen(screen)` uses `viewModel()` (activity store); the TS
 * store behind `screenScopedViewModel` is the same activity-wide store (onboarding is a legacy screen, so it isn't
 * cleared), which lets `ImportScreen`/`CSVScreen` reach this instance for `importSkip`/`importFinished`.
 */
export const OnboardingScreen = composable(function OnboardingScreen(): ReactNode {
  const viewModel = screenScopedViewModel(OnboardingViewModel);
  const uiState = viewModel.uiState();
  const state = viewModel.state.value;
  const isSystemDarkTheme = isSystemInDarkTheme();
  const { colors, motion } = useFern();

  // onScreenStart { viewModel.start(screen, isSystemDarkMode) }
  LaunchedEffect([true], () => Effect.sync(() => viewModel.start(isSystemDarkTheme)));
  useBackHandler(() => viewModel.onBackPressed());

  const onEvent = (event: OnboardingEvent): void => viewModel.onEvent(event);
  // Kotlin `nav.onBackPressed()`: the VM's handler first, else pop
  const back = (): void => {
    if (!viewModel.onBackPressed() && router.canGoBack()) router.back();
  };

  let content: ReactNode;
  switch (state) {
    case OnboardingState.SPLASH:
    case OnboardingState.LOGIN:
      content = (
        <SplashLoginStep
          splash={state === OnboardingState.SPLASH}
          onOfflineLogin={() => onEvent(OnboardingEvent.LoginOfflineAccount)}
        />
      );
      break;
    case OnboardingState.CHOOSE_PATH:
      content = (
        <ChoosePathStep
          onClose={back}
          onStartImport={() => onEvent(OnboardingEvent.StartImport)}
          onStartFresh={() => onEvent(OnboardingEvent.StartFresh)}
        />
      );
      break;
    case OnboardingState.CURRENCY:
      content = (
        <CurrencyStep
          preselected={uiState.currency}
          onBack={back}
          onSetCurrency={(baseCurrency) => onEvent(OnboardingEvent.SetBaseCurrency({ baseCurrency }))}
        />
      );
      break;
    case OnboardingState.ACCOUNTS:
      content = (
        <AccountsStep
          baseCurrency={uiState.currency.code}
          accounts={uiState.accounts}
          suggestions={uiState.accountSuggestions}
          onBack={back}
          onCreateAccount={(data) => onEvent(OnboardingEvent.CreateAccount({ data }))}
          onEditAccount={(account, newBalance) => onEvent(OnboardingEvent.EditAccount({ account, newBalance }))}
          onDone={() => onEvent(OnboardingEvent.OnAddAccountsDone)}
          onSkip={() => onEvent(OnboardingEvent.OnAddAccountsSkip)}
        />
      );
      break;
    case OnboardingState.CATEGORIES:
      content = (
        <CategoriesStep
          categories={uiState.categories}
          suggestions={uiState.categorySuggestions}
          onBack={back}
          onCreateCategory={(data) => onEvent(OnboardingEvent.CreateCategory({ data }))}
          onEditCategory={(updatedCategory) => onEvent(OnboardingEvent.EditCategory({ updatedCategory }))}
          onDone={() => onEvent(OnboardingEvent.OnAddCategoriesDone)}
          onSkip={() => onEvent(OnboardingEvent.OnAddCategoriesSkip)}
        />
      );
      break;
  }

  // SPLASH → LOGIN is one continuous animation inside SplashLoginStep, so both share a key.
  const stepKey = state === OnboardingState.SPLASH ? OnboardingState.LOGIN : state;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.View key={stepKey} entering={FadeIn.duration(motion.base)} style={{ flex: 1 }}>
        {content}
      </Animated.View>
    </View>
  );
});
