import type { ReactNode } from 'react';
import { TransactionsScreen } from '@ivy/fern/screens/transactions/TransactionsScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function TransactionsRoute(): ReactNode {
  const screen = Routes.transactions.useScreen();
  return (
    <RestartOnFocus>
      <TransactionsScreen screen={screen} />
    </RestartOnFocus>
  );
}
