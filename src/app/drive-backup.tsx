import type { ReactNode } from 'react';
import { DriveBackupScreen } from '@ivy/features/drive-backup/screens/DriveBackupScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function DriveBackupRoute(): ReactNode {
  const screen = Routes.driveBackup.useScreen();
  return <DriveBackupScreen launchedFromOnboarding={screen.launchedFromOnboarding} />;
}
