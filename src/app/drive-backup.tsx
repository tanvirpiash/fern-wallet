import type { ReactNode } from 'react';
import { DriveBackupScreen } from '@ivy/fern/screens/settings/DriveBackupScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function DriveBackupRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <DriveBackupScreen />
    </RestartOnFocus>
  );
}
