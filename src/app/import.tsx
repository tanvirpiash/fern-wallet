import type { ReactNode } from 'react';
import { ImportScreen } from '@fern/features/import/screens/ImportScreen';
import { Routes } from '@fern/navigation/Screens';

export default function ImportRoute(): ReactNode {
  const screen = Routes.import.useScreen();
  return <ImportScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
