import type { ReactNode } from 'react';
import { CSVScreen } from '@ivy/fern/screens/onboarding/csv/CSVScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function CsvRoute(): ReactNode {
  const screen = Routes.csv.useScreen();
  return (
    <RestartOnFocus>
      <CSVScreen screen={screen} />
    </RestartOnFocus>
  );
}
