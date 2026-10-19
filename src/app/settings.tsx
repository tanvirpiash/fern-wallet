import type { ReactNode } from 'react';
import { SettingsScreen } from '@ivy/fern/screens/settings/SettingsScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function SettingsRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <SettingsScreen />
    </RestartOnFocus>
  );
}
