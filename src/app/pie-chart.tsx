import type { ReactNode } from 'react';
import { PieChartStatisticScreen } from '@fern/features/piechart/screens/PieChartStatisticScreen';
import { Routes } from '@fern/navigation/Screens';

export default function PieChartRoute(): ReactNode {
  const screen = Routes.pieChart.useScreen();
  return <PieChartStatisticScreen screen={screen} />;
}
