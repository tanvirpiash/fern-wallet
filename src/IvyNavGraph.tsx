import type { ReactNode } from 'react';
import { composable } from '@ivy/compose/runtime';
import { FreshPlaceholder } from '@ivy/fern/screens/FreshPlaceholder';
import type { Screen } from '@ivy/navigation/Screen';

/**
 * NOTE(port): Kotlin `BoxWithConstraintsScope.IvyNavGraph(screen: Screen?)` — the scope receiver is dropped.
 * Fresh UI (user decision): every branch renders `FreshPlaceholder` until its fresh screen lands in iteration 4;
 * the comment on each branch names the Kotlin composable it becomes (`screen` is narrowed per branch, ready to pass).
 */
// @ExperimentalFoundationApi
// @ExperimentalAnimationApi
// @Suppress("CyclomaticComplexMethod", "FunctionNaming")
export const IvyNavGraph = composable(function IvyNavGraph({ screen }: { screen: Screen | null }): ReactNode {
  if (screen == null) {
    // show nothing
    return null;
  }

  switch (screen._tag) {
    case 'MainScreen':
      // MainScreen(screen = screen)
      return <FreshPlaceholder name="MainScreen" />;
    case 'OnboardingScreen':
      // OnboardingScreen(screen = screen)
      return <FreshPlaceholder name="OnboardingScreen" />;
    case 'ExchangeRatesScreen':
      // ExchangeRatesScreen()
      return <FreshPlaceholder name="ExchangeRatesScreen" />;
    case 'EditTransactionScreen':
      // EditTransactionScreen(screen = screen)
      return <FreshPlaceholder name="EditTransactionScreen" />;
    case 'TransactionsScreen':
      // TransactionsScreen(screen = screen)
      return <FreshPlaceholder name="TransactionsScreen" />;
    case 'PieChartStatisticScreen':
      // PieChartStatisticScreen(screen = screen)
      return <FreshPlaceholder name="PieChartStatisticScreen" />;
    case 'CategoriesScreen':
      // CategoriesScreen(screen = screen)
      return <FreshPlaceholder name="CategoriesScreen" />;
    case 'SettingsScreen':
      // SettingsScreen()
      return <FreshPlaceholder name="SettingsScreen" />;
    case 'PlannedPaymentsScreen':
      // PlannedPaymentsScreen(screen = screen)
      return <FreshPlaceholder name="PlannedPaymentsScreen" />;
    case 'EditPlannedScreen':
      // EditPlannedScreen(screen = screen)
      return <FreshPlaceholder name="EditPlannedScreen" />;
    case 'BalanceScreen':
      // BalanceScreen(screen = screen)
      return <FreshPlaceholder name="BalanceScreen" />;
    case 'ImportScreen':
      // ImportCSVScreen(screen = screen)
      return <FreshPlaceholder name="ImportScreen" />;
    case 'ReportScreen':
      // ReportScreen(screen = screen)
      return <FreshPlaceholder name="ReportScreen" />;
    case 'BudgetScreen':
      // BudgetScreen(screen = screen)
      return <FreshPlaceholder name="BudgetScreen" />;
    case 'LoansScreen':
      // LoansScreen(screen = screen)
      return <FreshPlaceholder name="LoansScreen" />;
    case 'LoanDetailsScreen':
      // LoanDetailsScreen(screen = screen)
      return <FreshPlaceholder name="LoanDetailsScreen" />;
    case 'SearchScreen':
      // SearchScreen(screen = screen)
      return <FreshPlaceholder name="SearchScreen" />;
    case 'CSVScreen':
      // CSVScreen(screen = screen)
      return <FreshPlaceholder name="CSVScreen" />;
    case 'FeaturesScreen':
      // FeaturesScreenImpl()
      return <FreshPlaceholder name="FeaturesScreen" />;
    case 'AttributionsScreen':
      // AttributionsScreenImpl()
      return <FreshPlaceholder name="AttributionsScreen" />;
    case 'ContributorsScreen':
      // ContributorsScreenImpl()
      return <FreshPlaceholder name="ContributorsScreen" />;
    case 'ReleasesScreen':
      // ReleasesScreenImpl()
      return <FreshPlaceholder name="ReleasesScreen" />;
    case 'DisclaimerScreen':
      // DisclaimerScreenImpl()
      return <FreshPlaceholder name="DisclaimerScreen" />;
    case 'PollScreen':
      // PollScreen()
      return <FreshPlaceholder name="PollScreen" />;
    case 'DriveBackupScreen':
      // DriveBackupScreen()
      return <FreshPlaceholder name="DriveBackupScreen" />;
  }
});
