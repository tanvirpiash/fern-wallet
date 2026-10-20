// UI: Fresh UI (Fern). Kotlin `ImportCSVScreen(screen)`: the step selects IMPORT_FROM / INSTRUCTIONS / LOADING /
// RESULT; Skip / Finish hand back to onboarding when it opened the screen. The layout is new.
import type { ReactNode } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useFern } from '@ivy/fern/ui';
import { ImportStep, useImportScreen } from '../hooks/useImportScreen';
import { ImportFromStep } from './ImportFromStep';
import { ImportProgressView } from './ImportProgressView';
import { ImportResultView } from './ImportResultView';
import { InstructionsStep } from './InstructionsStep';

export function ImportScreen({ launchedFromOnboarding }: { launchedFromOnboarding: boolean }): ReactNode {
  const screen = useImportScreen(launchedFromOnboarding);
  const { motion } = useFern();
  const { importStep, importType, importResult } = screen;

  let content: ReactNode;
  if (importStep === ImportStep.LOADING) {
    content = <ImportProgressView progressPercent={screen.importProgressPercent} />;
  } else if (importStep === ImportStep.RESULT && importResult != null) {
    content = (
      <ImportResultView
        result={importResult}
        launchedFromOnboarding={launchedFromOnboarding}
        onBack={screen.back}
        onFinish={screen.finish}
      />
    );
  } else if (importStep === ImportStep.INSTRUCTIONS && importType != null) {
    content = (
      <InstructionsStep
        importType={importType}
        hasSkip={launchedFromOnboarding}
        onBack={screen.back}
        onSkip={screen.skip}
        onUploadClick={screen.uploadFile}
      />
    );
  } else {
    content = (
      <ImportFromStep
        hasSkip={launchedFromOnboarding}
        launchedFromOnboarding={launchedFromOnboarding}
        onBack={screen.back}
        onSkip={screen.skip}
        onImportFrom={screen.setImportType}
      />
    );
  }

  return (
    <Animated.View key={importStep} entering={FadeIn.duration(motion.base)} style={{ flex: 1 }}>
      {content}
    </Animated.View>
  );
}
