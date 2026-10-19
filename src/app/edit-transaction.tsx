import type { ReactNode } from 'react';
import { EditTransactionScreen } from '@ivy/fern/screens/edit/EditTransactionScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function EditTransactionRoute(): ReactNode {
  const screen = Routes.editTransaction.useScreen();
  return (
    <RestartOnFocus>
      <EditTransactionScreen screen={screen} />
    </RestartOnFocus>
  );
}
