import type { ReactNode } from 'react';
import { PieChartStatisticScreen } from '@ivy/features/piechart/screens/PieChartStatisticScreen';
import { Routes } from '@ivy/navigation/Screens';

export default function PieChartRoute(): ReactNode {
  const screen = Routes.pieChart.useScreen();
  return <PieChartStatisticScreen screen={screen} />;
}
