import type { ReactNode } from 'react';
import { TransactionsScreen } from '@ivy/features/transactions/screens/TransactionsScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function TransactionsRoute(): ReactNode {
  return <TransactionsScreen screen={Routes.transactions.useScreen()} />;
}
