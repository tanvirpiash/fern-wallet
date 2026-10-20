import type { ReactNode } from 'react';
import { EditPlannedScreen } from '@ivy/features/planned/screens/EditPlannedScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function EditPlannedRoute(): ReactNode {
  const screen = Routes.editPlanned.useScreen();
  return <EditPlannedScreen screen={screen} />;
}
