import type { ReactNode } from 'react';
import { BalanceScreen } from '@ivy/fern/screens/loans/BalanceScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function BalanceRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <BalanceScreen />
    </RestartOnFocus>
  );
}
