import type { ReactNode } from 'react';
import { EditTransactionScreen } from '@fern/features/transactions/edit/screens/EditTransactionScreen';
import { Routes } from '@fern/navigation/Screens';

export default function EditTransactionRoute(): ReactNode {
  const screen = Routes.editTransaction.useScreen();
  return <EditTransactionScreen screen={screen} />;
}
