import type { ReactNode } from 'react';
import { EditPlannedScreen } from '@ivy/fern/screens/transactions/EditPlannedScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function EditPlannedRoute(): ReactNode {
  const screen = Routes.editPlanned.useScreen();
  return (
    <RestartOnFocus>
      <EditPlannedScreen screen={screen} />
    </RestartOnFocus>
  );
}
