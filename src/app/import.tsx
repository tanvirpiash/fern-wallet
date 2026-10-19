import type { ReactNode } from 'react';
import { ImportCSVScreen } from '@ivy/fern/screens/onboarding/import/ImportScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function ImportRoute(): ReactNode {
  const screen = Routes.import.useScreen();
  return (
    <RestartOnFocus>
      <ImportCSVScreen screen={screen} />
    </RestartOnFocus>
  );
}
