// UI: Fresh UI (Fern). Kotlin `ImportCSVScreen(screen: ImportScreen)` contract: `start(screen)` on screen start,
// `importStep` (default IMPORT_FROM) selects IMPORT_FROM / INSTRUCTIONS / LOADING / RESULT, `setImportType`,
// `uploadFile(LocalContext.current)`, `skip`/`finish` with the onboarding VM. The layout is new.
import * as Effect from 'effect/Effect';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LocalContext } from '@ivy/compose/platform';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
import { useFern } from '@ivy/fern/ui';
import { ImportStep } from '@ivy/importdata/csvimport/ImportStep';
import { ImportViewModel } from '@ivy/importdata/csvimport/ImportViewModel';
import { useBackHandler } from '@ivy/navigation/routing';
import type { ImportScreen as ImportScreenArgs } from '@ivy/navigation/Screens';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { ImportFromStep } from './ImportFromStep';
import { ImportProgressView } from './ImportProgressView';
import { ImportResultView } from './ImportResultView';
import { InstructionsStep } from './InstructionsStep';

/**
 * Kotlin `ImportCSVScreen(screen)`. Both VMs come from the activity-wide store (Kotlin `viewModel()`), so the
 * onboarding VM is the instance the onboarding screen uses.
 */
export const ImportCSVScreen = composable(function ImportCSVScreen({
  screen,
}: {
  screen: ImportScreenArgs;
}): ReactNode {
  const viewModel = screenScopedViewModel(ImportViewModel);
  const onboardingViewModel = screenScopedViewModel(OnboardingViewModel);
  const context = LocalContext.current;
  const { motion } = useFern();

  // observeAsState(initial)
  const importStep = viewModel.importStep.value ?? ImportStep.IMPORT_FROM;
  const importType = viewModel.importType.value;
  const importProgressPercent = viewModel.importProgressPercent.value ?? 0;
  const importResult = viewModel.importResult.value;

  // onScreenStart { viewModel.start(screen) }
  LaunchedEffect([true], () => Effect.sync(() => viewModel.start(screen)));
  useBackHandler(() => viewModel.onBackPressed());

  // Kotlin `nav.onBackPressed()`: the VM's handler first, else pop
  const back = (): void => {
    if (!viewModel.onBackPressed() && router.canGoBack()) router.back();
  };
  const onSkip = (): void => viewModel.skip(screen, onboardingViewModel);

  let content: ReactNode;
  if (importStep === ImportStep.LOADING) {
    content = <ImportProgressView progressPercent={importProgressPercent} />;
  } else if (importStep === ImportStep.RESULT && importResult != null) {
    content = (
      <ImportResultView
        result={importResult}
        launchedFromOnboarding={screen.launchedFromOnboarding}
        onBack={back}
        onFinish={() => viewModel.finish(screen, onboardingViewModel)}
      />
    );
  } else if (importStep === ImportStep.INSTRUCTIONS && importType != null) {
    content = (
      <InstructionsStep
        importType={importType}
        hasSkip={screen.launchedFromOnboarding}
        onBack={back}
        onSkip={onSkip}
        onUploadClick={() => viewModel.uploadFile(context)}
      />
    );
  } else {
    content = (
      <ImportFromStep
        hasSkip={screen.launchedFromOnboarding}
        launchedFromOnboarding={screen.launchedFromOnboarding}
        onBack={back}
        onSkip={onSkip}
        onImportFrom={(type) => viewModel.setImportType(type)}
      />
    );
  }

  return (
    <Animated.View key={importStep} entering={FadeIn.duration(motion.base)} style={{ flex: 1 }}>
      {content}
    </Animated.View>
  );
});
