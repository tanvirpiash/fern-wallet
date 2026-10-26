import type { ReactNode } from 'react';
import { DriveBackupScreen } from '@fern/features/drive-backup/screens/DriveBackupScreen';
import { Routes } from '@fern/navigation/Screens';

export default function DriveBackupRoute(): ReactNode {
  const screen = Routes.driveBackup.useScreen();
  return <DriveBackupScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
