import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { type ImmutableList, persistentListOf } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { P, paramRoute } from './routing';
import type { TransactionItem } from '@ivy/features/transactions/logic/transactionItem';

/**
 * Kotlin `Screens.kt` (the sealed `Screen` classes) → Expo Router routes (user decision 2026-10-19: navigation fully on
 * Expo Router). Every screen is a route file in `src/app/` named after its path below. Screens without arguments are
 * plain paths (`router.push(Routes.settings)`); the Kotlin data classes with arguments stay as the typed arguments the
 * ViewModels receive (`viewModel.start(screen)`) and are `ParamRoute`s
 * (`router.push(Routes.editTransaction.href({ … }))`, route file: `Routes.editTransaction.useScreen()`).
 * `EditPlannedScreen.mandatoryFilled()` -> `mandatoryFilled(screen)`.
 */

export interface CSVScreen {
  readonly launchedFromOnboarding: boolean;
}

export function CSVScreen(p: CSVScreen): CSVScreen {
  return { ...p };
}

export interface EditTransactionScreen {
  readonly initialTransactionId: UUID | null;
  readonly type: TransactionType;
  // extras
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
}

export function EditTransactionScreen(
  p: Omit<EditTransactionScreen, 'accountId' | 'categoryId'> & { accountId?: UUID | null; categoryId?: UUID | null },
): EditTransactionScreen {
  return { accountId: null, categoryId: null, ...p };
}

export interface TransactionsScreen {
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly unspecifiedCategory: boolean | null;
  readonly transactionType: TransactionType | null;
  readonly accountIdFilterList: readonly UUID[];
  readonly transactions: readonly TransactionItem[];
}

export function TransactionsScreen(p: Partial<TransactionsScreen>): TransactionsScreen {
  return {
    accountId: null,
    categoryId: null,
    unspecifiedCategory: false,
    transactionType: null,
    accountIdFilterList: persistentListOf(),
    transactions: persistentListOf(),
    ...p,
  };
}

export interface PieChartStatisticScreen {
  readonly type: TransactionType;
  readonly filterExcluded: boolean;
  readonly accountList: ImmutableList<UUID>;
  readonly transactions: ImmutableList<TransactionItem>;
  readonly treatTransfersAsIncomeExpense: boolean;
}

export function PieChartStatisticScreen(
  p: Pick<PieChartStatisticScreen, 'type'> & Partial<PieChartStatisticScreen>,
): PieChartStatisticScreen {
  return {
    filterExcluded: true,
    accountList: persistentListOf(),
    transactions: persistentListOf(),
    treatTransfersAsIncomeExpense: false,
    ...p,
  };
}

export interface EditPlannedScreen {
  readonly plannedPaymentRuleId: UUID | null;
  readonly type: TransactionType;
  readonly amount: number | null;
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly title: string | null;
  readonly description: string | null;
}

export function EditPlannedScreen(
  p: Pick<EditPlannedScreen, 'plannedPaymentRuleId' | 'type'> & Partial<EditPlannedScreen>,
): EditPlannedScreen {
  return { amount: null, accountId: null, categoryId: null, title: null, description: null, ...p };
}

export function mandatoryFilled(self: EditPlannedScreen): boolean {
  return self.amount != null && self.amount > 0.0 && self.accountId != null;
}

export interface ImportScreen {
  readonly launchedFromOnboarding: boolean;
}

export function ImportScreen(p: ImportScreen): ImportScreen {
  return { ...p };
}

export interface LoanDetailsScreen {
  readonly loanId: UUID;
}

export function LoanDetailsScreen(p: LoanDetailsScreen): LoanDetailsScreen {
  return { ...p };
}

// NOTE(port): Kotlin `ContributorsScreen` / `ReleasesScreen` / `PollScreen` omitted (user decisions 2026-10-19).

/** Every screen of the app (Kotlin `Screen` subclasses) as an Expo Router route. */
export const Routes = {
  main: '/main',
  onboarding: '/onboarding',
  csv: paramRoute('/csv', CSVScreen, { launchedFromOnboarding: P.boolean }),
  editTransaction: paramRoute('/edit-transaction', EditTransactionScreen, {
    initialTransactionId: P.nullableString,
    type: P.enumOf(TransactionType),
    accountId: P.nullableString,
    categoryId: P.nullableString,
  }),
  transactions: paramRoute('/transactions', TransactionsScreen, {
    accountId: P.nullableString,
    categoryId: P.nullableString,
    unspecifiedCategory: P.nullableBoolean,
    transactionType: P.nullableEnumOf(TransactionType),
    accountIdFilterList: P.stringList,
    transactions: P.payloadList<TransactionItem>(),
  }),
  pieChart: paramRoute('/pie-chart', PieChartStatisticScreen, {
    type: P.enumOf(TransactionType),
    filterExcluded: P.boolean,
    accountList: P.stringList,
    transactions: P.payloadList<TransactionItem>(),
    treatTransfersAsIncomeExpense: P.boolean,
  }),
  editPlanned: paramRoute('/edit-planned', EditPlannedScreen, {
    plannedPaymentRuleId: P.nullableString,
    type: P.enumOf(TransactionType),
    amount: P.nullableNumber,
    accountId: P.nullableString,
    categoryId: P.nullableString,
    title: P.nullableString,
    description: P.nullableString,
  }),
  balance: '/balance',
  plannedPayments: '/planned-payments',
  categories: '/categories',
  settings: '/settings',
  import: paramRoute('/import', ImportScreen, { launchedFromOnboarding: P.boolean }),
  report: '/report',
  budgets: '/budgets',
  loans: '/loans',
  search: '/search',
  loanDetails: paramRoute('/loan-details', LoanDetailsScreen, { loanId: P.string }),
  exchangeRates: '/exchange-rates',
  features: '/features',
  attributions: '/attributions',
  disclaimer: '/disclaimer',
  driveBackup: '/drive-backup',
} as const;
