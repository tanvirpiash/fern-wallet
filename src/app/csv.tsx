import type { ReactNode } from 'react';
import { CsvScreen } from '@ivy/features/import/screens/CsvScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function CsvRoute(): ReactNode {
  const screen = Routes.csv.useScreen();
  return <CsvScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
