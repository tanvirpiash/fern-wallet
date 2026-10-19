import type { ReactNode } from 'react';
import { LoansScreen } from '@ivy/fern/screens/loans/LoansScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function LoansRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <LoansScreen />
    </RestartOnFocus>
  );
}
