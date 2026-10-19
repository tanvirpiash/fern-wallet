import type { ReactNode } from 'react';
import { BudgetScreen } from '@ivy/fern/screens/edit/BudgetScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function BudgetsRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <BudgetScreen />
    </RestartOnFocus>
  );
}
