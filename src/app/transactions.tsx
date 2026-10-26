import type { ReactNode } from 'react';
import { TransactionsScreen } from '@fern/features/transactions/screens/TransactionsScreen';
import { Routes } from '@fern/navigation/Screens';

export default function TransactionsRoute(): ReactNode {
  return <TransactionsScreen screen={Routes.transactions.useScreen()} />;
}
