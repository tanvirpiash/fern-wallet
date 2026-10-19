import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import { type ImmutableList, persistentListOf } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { ScreenBase } from './Screen';

/**
 * NOTE(port): `override val isLegacy: Boolean get() = true` is a constant field on every screen value
 * (`screen.isLegacy`), set by the factory / data object. Screens that don't override it have `isLegacy: false`.
 * `EditPlannedScreen.mandatoryFilled()` -> `mandatoryFilled(screen)`.
 */

export interface MainScreen extends ScreenBase {
  readonly _tag: 'MainScreen';
}

export const MainScreen: MainScreen = { _tag: 'MainScreen', isLegacy: true };

export interface OnboardingScreen extends ScreenBase {
  readonly _tag: 'OnboardingScreen';
}

export const OnboardingScreen: OnboardingScreen = { _tag: 'OnboardingScreen', isLegacy: true };

export interface CSVScreen extends ScreenBase {
  readonly _tag: 'CSVScreen';
  readonly launchedFromOnboarding: boolean;
}

export function CSVScreen(p: Omit<CSVScreen, '_tag' | 'isLegacy'>): CSVScreen {
  return { _tag: 'CSVScreen', ...p, isLegacy: true };
}

export interface EditTransactionScreen extends ScreenBase {
  readonly _tag: 'EditTransactionScreen';
  readonly initialTransactionId: UUID | null;
  readonly type: TransactionType;
  // extras
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
}

export function EditTransactionScreen(
  p: Omit<EditTransactionScreen, '_tag' | 'isLegacy' | 'accountId' | 'categoryId'> & {
    accountId?: UUID | null;
    categoryId?: UUID | null;
  },
): EditTransactionScreen {
  return { _tag: 'EditTransactionScreen', accountId: null, categoryId: null, ...p, isLegacy: true };
}

export interface TransactionsScreen extends ScreenBase {
  readonly _tag: 'TransactionsScreen';
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly unspecifiedCategory: boolean | null;
  readonly transactionType: TransactionType | null;
  readonly accountIdFilterList: readonly UUID[];
  readonly transactions: readonly Transaction[];
}

export function TransactionsScreen(
  p: Omit<
    TransactionsScreen,
    | '_tag'
    | 'isLegacy'
    | 'accountId'
    | 'categoryId'
    | 'unspecifiedCategory'
    | 'transactionType'
    | 'accountIdFilterList'
    | 'transactions'
  > & {
    accountId?: UUID | null;
    categoryId?: UUID | null;
    unspecifiedCategory?: boolean | null;
    transactionType?: TransactionType | null;
    accountIdFilterList?: readonly UUID[];
    transactions?: readonly Transaction[];
  },
): TransactionsScreen {
  return {
    _tag: 'TransactionsScreen',
    accountId: null,
    categoryId: null,
    unspecifiedCategory: false,
    transactionType: null,
    accountIdFilterList: persistentListOf(),
    transactions: persistentListOf(),
    ...p,
    isLegacy: true,
  };
}

export interface PieChartStatisticScreen extends ScreenBase {
  readonly _tag: 'PieChartStatisticScreen';
  readonly type: TransactionType;
  readonly filterExcluded: boolean;
  readonly accountList: ImmutableList<UUID>;
  readonly transactions: ImmutableList<Transaction>;
  readonly treatTransfersAsIncomeExpense: boolean;
}

export function PieChartStatisticScreen(
  p: Omit<
    PieChartStatisticScreen,
    '_tag' | 'isLegacy' | 'filterExcluded' | 'accountList' | 'transactions' | 'treatTransfersAsIncomeExpense'
  > & {
    filterExcluded?: boolean;
    accountList?: ImmutableList<UUID>;
    transactions?: ImmutableList<Transaction>;
    treatTransfersAsIncomeExpense?: boolean;
  },
): PieChartStatisticScreen {
  return {
    _tag: 'PieChartStatisticScreen',
    filterExcluded: true,
    accountList: persistentListOf(),
    transactions: persistentListOf(),
    treatTransfersAsIncomeExpense: false,
    ...p,
    isLegacy: true,
  };
}

export interface EditPlannedScreen extends ScreenBase {
  readonly _tag: 'EditPlannedScreen';
  readonly plannedPaymentRuleId: UUID | null;
  readonly type: TransactionType;
  readonly amount: number | null;
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly title: string | null;
  readonly description: string | null;
}

export function EditPlannedScreen(
  p: Omit<EditPlannedScreen, '_tag' | 'isLegacy' | 'amount' | 'accountId' | 'categoryId' | 'title' | 'description'> & {
    amount?: number | null;
    accountId?: UUID | null;
    categoryId?: UUID | null;
    title?: string | null;
    description?: string | null;
  },
): EditPlannedScreen {
  return {
    _tag: 'EditPlannedScreen',
    amount: null,
    accountId: null,
    categoryId: null,
    title: null,
    description: null,
    ...p,
    isLegacy: true,
  };
}

export function mandatoryFilled(self: EditPlannedScreen): boolean {
  return self.amount != null && self.amount > 0.0 && self.accountId != null;
}

export interface BalanceScreen extends ScreenBase {
  readonly _tag: 'BalanceScreen';
}

export const BalanceScreen: BalanceScreen = { _tag: 'BalanceScreen', isLegacy: true };

export interface PlannedPaymentsScreen extends ScreenBase {
  readonly _tag: 'PlannedPaymentsScreen';
}

export const PlannedPaymentsScreen: PlannedPaymentsScreen = { _tag: 'PlannedPaymentsScreen', isLegacy: true };

export interface CategoriesScreen extends ScreenBase {
  readonly _tag: 'CategoriesScreen';
}

export const CategoriesScreen: CategoriesScreen = { _tag: 'CategoriesScreen', isLegacy: true };

export interface SettingsScreen extends ScreenBase {
  readonly _tag: 'SettingsScreen';
}

export const SettingsScreen: SettingsScreen = { _tag: 'SettingsScreen', isLegacy: true };

export interface ImportScreen extends ScreenBase {
  readonly _tag: 'ImportScreen';
  readonly launchedFromOnboarding: boolean;
}

export function ImportScreen(p: Omit<ImportScreen, '_tag' | 'isLegacy'>): ImportScreen {
  return { _tag: 'ImportScreen', ...p, isLegacy: true };
}

export interface ReportScreen extends ScreenBase {
  readonly _tag: 'ReportScreen';
}

export const ReportScreen: ReportScreen = { _tag: 'ReportScreen', isLegacy: true };

export interface BudgetScreen extends ScreenBase {
  readonly _tag: 'BudgetScreen';
}

export const BudgetScreen: BudgetScreen = { _tag: 'BudgetScreen', isLegacy: true };

export interface LoansScreen extends ScreenBase {
  readonly _tag: 'LoansScreen';
}

export const LoansScreen: LoansScreen = { _tag: 'LoansScreen', isLegacy: true };

export interface SearchScreen extends ScreenBase {
  readonly _tag: 'SearchScreen';
}

export const SearchScreen: SearchScreen = { _tag: 'SearchScreen', isLegacy: true };

export interface LoanDetailsScreen extends ScreenBase {
  readonly _tag: 'LoanDetailsScreen';
  readonly loanId: UUID;
}

export function LoanDetailsScreen(p: Omit<LoanDetailsScreen, '_tag' | 'isLegacy'>): LoanDetailsScreen {
  return { _tag: 'LoanDetailsScreen', ...p, isLegacy: true };
}

export interface ExchangeRatesScreen extends ScreenBase {
  readonly _tag: 'ExchangeRatesScreen';
}

export const ExchangeRatesScreen: ExchangeRatesScreen = { _tag: 'ExchangeRatesScreen', isLegacy: true };

export interface FeaturesScreen extends ScreenBase {
  readonly _tag: 'FeaturesScreen';
}

export const FeaturesScreen: FeaturesScreen = { _tag: 'FeaturesScreen', isLegacy: false };

export interface AttributionsScreen extends ScreenBase {
  readonly _tag: 'AttributionsScreen';
}

export const AttributionsScreen: AttributionsScreen = { _tag: 'AttributionsScreen', isLegacy: false };

export interface ContributorsScreen extends ScreenBase {
  readonly _tag: 'ContributorsScreen';
}

export const ContributorsScreen: ContributorsScreen = { _tag: 'ContributorsScreen', isLegacy: false };

export interface ReleasesScreen extends ScreenBase {
  readonly _tag: 'ReleasesScreen';
}

export const ReleasesScreen: ReleasesScreen = { _tag: 'ReleasesScreen', isLegacy: false };

export interface DisclaimerScreen extends ScreenBase {
  readonly _tag: 'DisclaimerScreen';
}

export const DisclaimerScreen: DisclaimerScreen = { _tag: 'DisclaimerScreen', isLegacy: false };

export interface PollScreen extends ScreenBase {
  readonly _tag: 'PollScreen';
}

export const PollScreen: PollScreen = { _tag: 'PollScreen', isLegacy: false };

export interface DriveBackupScreen extends ScreenBase {
  readonly _tag: 'DriveBackupScreen';
}

export const DriveBackupScreen: DriveBackupScreen = { _tag: 'DriveBackupScreen', isLegacy: false };
