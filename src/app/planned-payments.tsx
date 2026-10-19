import type { ReactNode } from 'react';
import { PlannedPaymentsScreen } from '@ivy/fern/screens/transactions/PlannedPaymentsScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function PlannedPaymentsRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <PlannedPaymentsScreen />
    </RestartOnFocus>
  );
}
