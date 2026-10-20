import type { ReactNode } from 'react';
import { ImportScreen } from '@ivy/features/import/screens/ImportScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function ImportRoute(): ReactNode {
  const screen = Routes.import.useScreen();
  return <ImportScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
