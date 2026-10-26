import type { ReactNode } from 'react';
import { CsvScreen } from '@fern/features/import/screens/CsvScreen';
import { Routes } from '@fern/navigation/Screens';

export default function CsvRoute(): ReactNode {
  const screen = Routes.csv.useScreen();
  return <CsvScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
