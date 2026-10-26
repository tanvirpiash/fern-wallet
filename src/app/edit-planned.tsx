import type { ReactNode } from 'react';
import { EditPlannedScreen } from '@fern/features/planned/screens/EditPlannedScreen';
import { Routes } from '@fern/navigation/Screens';

export default function EditPlannedRoute(): ReactNode {
  const screen = Routes.editPlanned.useScreen();
  return <EditPlannedScreen screen={screen} />;
}
