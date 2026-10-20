import type { ReactNode } from 'react';
import { EditTransactionScreen } from '@ivy/features/transactions/edit/screens/EditTransactionScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function EditTransactionRoute(): ReactNode {
  const screen = Routes.editTransaction.useScreen();
  return <EditTransactionScreen screen={screen} />;
}
