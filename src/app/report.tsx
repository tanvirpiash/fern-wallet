import type { ReactNode } from 'react';
import { ReportScreen } from '@ivy/fern/screens/reports/ReportScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function ReportRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <ReportScreen />
    </RestartOnFocus>
  );
}
