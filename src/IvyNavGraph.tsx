import { Fragment, type ReactNode } from 'react';
import { composable } from '@ivy/compose/runtime';
import { AttributionsScreenImpl } from '@ivy/fern/screens/misc/AttributionsScreen';
import { ContributorsScreenImpl } from '@ivy/fern/screens/misc/ContributorsScreen';
import { FeaturesScreenImpl } from '@ivy/fern/screens/misc/FeaturesScreen';
import { PollScreen } from '@ivy/fern/screens/misc/PollScreen';
import { ReleasesScreenImpl } from '@ivy/fern/screens/misc/ReleasesScreen';
import { SearchScreen } from '@ivy/fern/screens/misc/SearchScreen';
import { DriveBackupScreen } from '@ivy/fern/screens/settings/DriveBackupScreen';
import { ExchangeRatesScreen } from '@ivy/fern/screens/settings/ExchangeRatesScreen';
import { SettingsScreen } from '@ivy/fern/screens/settings/SettingsScreen';
import { PieChartStatisticScreen } from '@ivy/fern/screens/reports/PieChartStatisticScreen';
import { ReportScreen } from '@ivy/fern/screens/reports/ReportScreen';
import { MainScreenView } from '@ivy/fern/screens/main/MainScreen';
import { BalanceScreen } from '@ivy/fern/screens/loans/BalanceScreen';
import { LoanDetailsScreen } from '@ivy/fern/screens/loans/LoanDetailsScreen';
import { LoansScreen } from '@ivy/fern/screens/loans/LoansScreen';
import { EditPlannedScreen } from '@ivy/fern/screens/transactions/EditPlannedScreen';
import { PlannedPaymentsScreen } from '@ivy/fern/screens/transactions/PlannedPaymentsScreen';
import { TransactionsScreen } from '@ivy/fern/screens/transactions/TransactionsScreen';
import { CSVScreen } from '@ivy/fern/screens/onboarding/csv/CSVScreen';
import { DisclaimerScreenImpl } from '@ivy/fern/screens/onboarding/DisclaimerScreen';
import { ImportCSVScreen } from '@ivy/fern/screens/onboarding/import/ImportScreen';
import { OnboardingScreen } from '@ivy/fern/screens/onboarding/OnboardingScreen';
import { BudgetScreen } from '@ivy/fern/screens/edit/BudgetScreen';
import { CategoriesScreen } from '@ivy/fern/screens/edit/CategoriesScreen';
import { EditTransactionScreen } from '@ivy/fern/screens/edit/EditTransactionScreen';
import { screenKey } from '@ivy/fern/screens/screenKey';
import type { Screen } from '@ivy/navigation/Screen';

/**
 * NOTE(port): Kotlin `BoxWithConstraintsScope.IvyNavGraph(screen: Screen?)` — the scope receiver is dropped.
 * Fresh UI (user decision): every branch renders its Fern screen from `src/fern/screens/**`; the comment on each
 * branch names the Kotlin composable it replaces. The body is keyed by the screen object (`screenKey`) so pushing a
 * screen of the same type (account → category detail) mounts fresh, and "on start" effects run again.
 */
// @ExperimentalFoundationApi
// @ExperimentalAnimationApi
// @Suppress("CyclomaticComplexMethod", "FunctionNaming")
export const IvyNavGraph = composable(function IvyNavGraph({ screen }: { screen: Screen | null }): ReactNode {
  if (screen == null) {
    // show nothing
    return null;
  }

  return <Fragment key={screenKey(screen)}>{screenContent(screen)}</Fragment>;
});

function screenContent(screen: Screen): ReactNode {
  switch (screen._tag) {
    case 'MainScreen':
      // MainScreen(screen = screen)
      return <MainScreenView screen={screen} />;
    case 'OnboardingScreen':
      // OnboardingScreen(screen = screen)
      return <OnboardingScreen screen={screen} />;
    case 'ExchangeRatesScreen':
      // ExchangeRatesScreen()
      return <ExchangeRatesScreen />;
    case 'EditTransactionScreen':
      // EditTransactionScreen(screen = screen)
      return <EditTransactionScreen screen={screen} />;
    case 'TransactionsScreen':
      // TransactionsScreen(screen = screen)
      return <TransactionsScreen screen={screen} />;
    case 'PieChartStatisticScreen':
      // PieChartStatisticScreen(screen = screen)
      return <PieChartStatisticScreen screen={screen} />;
    case 'CategoriesScreen':
      // CategoriesScreen(screen = screen)
      return <CategoriesScreen screen={screen} />;
    case 'SettingsScreen':
      // SettingsScreen()
      return <SettingsScreen />;
    case 'PlannedPaymentsScreen':
      // PlannedPaymentsScreen(screen = screen)
      return <PlannedPaymentsScreen />;
    case 'EditPlannedScreen':
      // EditPlannedScreen(screen = screen)
      return <EditPlannedScreen screen={screen} />;
    case 'BalanceScreen':
      // BalanceScreen(screen = screen)
      return <BalanceScreen screen={screen} />;
    case 'ImportScreen':
      // ImportCSVScreen(screen = screen)
      return <ImportCSVScreen screen={screen} />;
    case 'ReportScreen':
      // ReportScreen(screen = screen)
      return <ReportScreen />;
    case 'BudgetScreen':
      // BudgetScreen(screen = screen)
      return <BudgetScreen screen={screen} />;
    case 'LoansScreen':
      // LoansScreen(screen = screen)
      return <LoansScreen screen={screen} />;
    case 'LoanDetailsScreen':
      // LoanDetailsScreen(screen = screen)
      return <LoanDetailsScreen screen={screen} />;
    case 'SearchScreen':
      // SearchScreen(screen = screen)
      return <SearchScreen screen={screen} />;
    case 'CSVScreen':
      // CSVScreen(screen = screen)
      return <CSVScreen screen={screen} />;
    case 'FeaturesScreen':
      // FeaturesScreenImpl()
      return <FeaturesScreenImpl />;
    case 'AttributionsScreen':
      // AttributionsScreenImpl()
      return <AttributionsScreenImpl />;
    case 'ContributorsScreen':
      // ContributorsScreenImpl()
      return <ContributorsScreenImpl />;
    case 'ReleasesScreen':
      // ReleasesScreenImpl()
      return <ReleasesScreenImpl />;
    case 'DisclaimerScreen':
      // DisclaimerScreenImpl()
      return <DisclaimerScreenImpl />;
    case 'PollScreen':
      // PollScreen()
      return <PollScreen />;
    case 'DriveBackupScreen':
      // DriveBackupScreen()
      return <DriveBackupScreen />;
  }
}
