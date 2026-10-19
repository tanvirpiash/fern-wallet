import type { ReactNode } from 'react';
import { DisclaimerScreenImpl } from '@ivy/fern/screens/onboarding/DisclaimerScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function DisclaimerRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <DisclaimerScreenImpl />
    </RestartOnFocus>
  );
}
