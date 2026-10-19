import type { ReactNode } from 'react';
import { MainScreenView } from '@ivy/fern/screens/main/MainScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function MainRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <MainScreenView />
    </RestartOnFocus>
  );
}
