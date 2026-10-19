import type { ReactNode } from 'react';
import { FeaturesScreenImpl } from '@ivy/fern/screens/misc/FeaturesScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function FeaturesRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <FeaturesScreenImpl />
    </RestartOnFocus>
  );
}
