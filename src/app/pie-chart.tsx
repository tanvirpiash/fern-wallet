import type { ReactNode } from 'react';
import { PieChartStatisticScreen } from '@ivy/fern/screens/reports/PieChartStatisticScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';

export default function PieChartRoute(): ReactNode {
  const screen = Routes.pieChart.useScreen();
  return (
    <RestartOnFocus>
      <PieChartStatisticScreen screen={screen} />
    </RestartOnFocus>
  );
}
