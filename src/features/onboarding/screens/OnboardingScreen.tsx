// UI: Fresh UI (Fern). Kotlin `OnboardingScreen`: the step selects the content (splash/login → choose path →
// currency → accounts → categories); the hardware back and the in-screen back/close buttons go through the step's back
// handling. The layout is the new design.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useFern, FadeInView } from '@fern/fern/ui';
import { useOnboardingScreen } from '../hooks/useOnboardingScreen';
import { OnboardingStep } from '../logic/onboardingFlow';
import { AccountsStep } from './steps/AccountsStep';
import { CategoriesStep } from './steps/CategoriesStep';
import { ChoosePathStep } from './steps/ChoosePathStep';
import { CurrencyStep } from './steps/CurrencyStep';
import { SplashLoginStep } from './steps/SplashLoginStep';

export function OnboardingScreen(): ReactNode {
  const screen = useOnboardingScreen();
  const { colors, motion } = useFern();
  const { step } = screen;

  let content: ReactNode;
  switch (step) {
    case OnboardingStep.SPLASH:
    case OnboardingStep.LOGIN:
      content = <SplashLoginStep splash={step === OnboardingStep.SPLASH} onOfflineLogin={screen.loginOfflineAccount} />;
      break;
    case OnboardingStep.CHOOSE_PATH:
      content = (
        <ChoosePathStep
          onClose={screen.back}
          onStartImport={screen.startImport}
          onStartDriveRestore={screen.startDriveRestore}
          onStartFresh={screen.startFresh}
        />
      );
      break;
    case OnboardingStep.CURRENCY:
      content = (
        <CurrencyStep preselected={screen.currency} onBack={screen.back} onSetCurrency={screen.setBaseCurrency} />
      );
      break;
    case OnboardingStep.ACCOUNTS:
      content = (
        <AccountsStep
          baseCurrency={screen.currency.code}
          accounts={screen.accounts}
          suggestions={screen.accountSuggestions}
          onBack={screen.back}
          onCreateAccount={screen.createAccount}
          onEditAccount={screen.editAccount}
          onDone={screen.onAddAccountsDone}
          onSkip={screen.onAddAccountsSkip}
        />
      );
      break;
    case OnboardingStep.CATEGORIES:
      content = (
        <CategoriesStep
          categories={screen.categories}
          suggestions={screen.categorySuggestions}
          onBack={screen.back}
          onCreateCategory={screen.createCategory}
          onEditCategory={screen.editCategory}
          onDone={screen.onAddCategoriesDone}
          onSkip={screen.onAddCategoriesSkip}
        />
      );
      break;
  }

  // SPLASH → LOGIN is one continuous animation inside SplashLoginStep, so both share a key.
  const stepKey = step === OnboardingStep.SPLASH ? OnboardingStep.LOGIN : step;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FadeInView key={stepKey} duration={motion.base} style={{ flex: 1 }}>
        {content}
      </FadeInView>
    </View>
  );
}
