import type { ReactNode } from 'react';
import { LoanDetailsScreen } from '@ivy/features/loans/screens/LoanDetailsScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function LoanDetailsRoute(): ReactNode {
  const screen = Routes.loanDetails.useScreen();
  return <LoanDetailsScreen screen={screen} />;
}
