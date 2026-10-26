import type { ReactNode } from 'react';
import { LoanDetailsScreen } from '@fern/features/loans/screens/LoanDetailsScreen';
import { Routes } from '@fern/navigation/Screens';

export default function LoanDetailsRoute(): ReactNode {
  const screen = Routes.loanDetails.useScreen();
  return <LoanDetailsScreen screen={screen} />;
}
