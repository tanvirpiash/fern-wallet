import type { ReactNode } from 'react';
import { OnboardingScreen } from '@ivy/fern/screens/onboarding/OnboardingScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function OnboardingRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <OnboardingScreen />
    </RestartOnFocus>
  );
}
