import type {
  MainScreen,
  OnboardingScreen,
  CSVScreen,
  EditTransactionScreen,
  TransactionsScreen,
  PieChartStatisticScreen,
  EditPlannedScreen,
  BalanceScreen,
  PlannedPaymentsScreen,
  CategoriesScreen,
  SettingsScreen,
  ImportScreen,
  ReportScreen,
  BudgetScreen,
  LoansScreen,
  SearchScreen,
  LoanDetailsScreen,
  ExchangeRatesScreen,
  FeaturesScreen,
  AttributionsScreen,
  ContributorsScreen,
  ReleasesScreen,
  DisclaimerScreen,
  PollScreen,
  DriveBackupScreen,
} from './Screens';

/**
 * Marks a screen in the Ivy Wallet's navigation graph.
 * Extend it when creating a new screen.
 *
 * NOTE(port): sealed interface -> tagged union of every screen declared in `Screens.ts` (`_tag` = class name).
 */
export type Screen =
  | MainScreen
  | OnboardingScreen
  | CSVScreen
  | EditTransactionScreen
  | TransactionsScreen
  | PieChartStatisticScreen
  | EditPlannedScreen
  | BalanceScreen
  | PlannedPaymentsScreen
  | CategoriesScreen
  | SettingsScreen
  | ImportScreen
  | ReportScreen
  | BudgetScreen
  | LoansScreen
  | SearchScreen
  | LoanDetailsScreen
  | ExchangeRatesScreen
  | FeaturesScreen
  | AttributionsScreen
  | ContributorsScreen
  | ReleasesScreen
  | DisclaimerScreen
  | PollScreen
  | DriveBackupScreen;

export interface ScreenBase {
  readonly _tag: string;
  /**
   * Marks whether a given screen is a legacy Ivy Wallet one.
   * If it's a legacy screen, it automatically adds a Surface to make it work.
   * Do NOT mark new Material3 screens as legacy.
   *
   * (Kotlin default: `get() = false`)
   */
  readonly isLegacy: boolean;
}
