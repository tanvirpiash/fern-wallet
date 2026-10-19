import type { ReactNode } from 'react';
import { LoanDetailsScreen } from '@ivy/fern/screens/loans/LoanDetailsScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function LoanDetailsRoute(): ReactNode {
  const screen = Routes.loanDetails.useScreen();
  return (
    <RestartOnFocus>
      <LoanDetailsScreen screen={screen} />
    </RestartOnFocus>
  );
}
