import * as Layer from 'effect/Layer';
import { AccountsViewModel } from '@ivy/accounts/AccountsViewModel';
import { appContext, Context } from '@ivy/android/content/Context';
import { BalanceViewModel } from '@ivy/balance/BalanceViewModel';
import { setAppContext } from '@ivy/base/legacy/GlobalUtils';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { BudgetViewModel } from '@ivy/budgets/BudgetViewModel';
import { CategoriesViewModel } from '@ivy/categories/CategoriesViewModel';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DriveBackupViewModel } from '@ivy/drivebackup/ui/DriveBackupViewModel';
import { AppStarter } from '@ivy/domain/AppStarter';
import { FeaturesViewModel } from '@ivy/features/FeaturesViewModel';
import { CustomerJourneyCardsProvider } from '@ivy/home/customerjourney/CustomerJourneyCardsProvider';
import { HomeViewModel } from '@ivy/home/HomeViewModel';
import { CSVViewModel } from '@ivy/importdata/csv/CSVViewModel';
import { ImportViewModel } from '@ivy/importdata/csvimport/ImportViewModel';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LoanViewModel } from '@ivy/loans/loan/LoanViewModel';
import { LoanDetailsViewModel } from '@ivy/loans/loandetails/LoanDetailsViewModel';
import { MainViewModel } from '@ivy/main/MainViewModel';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { EditPlannedViewModel } from '@ivy/planned/edit/EditPlannedViewModel';
import { PlannedPaymentsViewModel } from '@ivy/planned/list/PlannedPaymentsViewModel';
import { SearchViewModel } from '@ivy/search/SearchViewModel';
import { SettingsViewModel } from '@ivy/settings/SettingsViewModel';
import { EditTransactionViewModel } from '@ivy/transaction/EditTransactionViewModel';
import { TransactionsViewModel } from '@ivy/transactions/TransactionsViewModel';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import {
  CalcTrnsIncomeExpenseAct,
  LegacyCalcTrnsIncomeExpenseAct,
} from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';

/**
 * Created by iliyan on 24.02.18.
 *
 * NOTE(port): `@HiltAndroidApp class IvyAndroidApp : Application()`. There is no Application object in React Native:
 * `onCreate()` is what every process start must run before using injected code — it builds the Hilt
 * `SingletonComponent` (the app `Layer`, see `appLayer`) into the app runtime. It runs for UI starts
 * (RootActivity) and headless starts (expo-background-task workers) through
 * `ensureAppRuntime()`.
 *
 * `Configuration.Provider` / `HiltWorkerFactory`: no WorkManager — Drive auto-backup is an expo-background-task task
 * (`src/features/drive-backup/background`), the reminder is scheduled notifications (`src/features/reminder`).
 */
export class IvyAndroidApp {
  // @Inject lateinit var workerFactory: HiltWorkerFactory — NOTE(port): see class note.
  // override val workManagerConfiguration — NOTE(port): see class note.

  onCreate(): Promise<void> {
    setAppContext(appContext); // appContext = this

    // NOTE(port): `if (BuildConfig.DEBUG) Timber.plant(DebugTree())` — Timber logs to the console in every build.

    return initAppRuntime(IvyAndroidApp.appLayer());
  }

  /**
   * The Hilt `SingletonComponent` (+ `ViewModelComponent`): every injectable reachable at runtime. Layers are memoized
   * by identity, so each service is built once.
   */
  static appLayer(): Layer.Layer<unknown> {
    return Layer.mergeAll(
      component(
        Context,
        AppStarter,
        // RootActivity @Inject fields
        IvyWalletCtx,
        CustomerJourneyCardsProvider,
        TimeConverter,
        TimeProvider,
        TimeFormatter,
        DateTimePicker,
        // NOTE(port): the `@AndroidEntryPoint` widget receivers are gone: widgets removed (user, 2026-10-20).
        // `runLegacy` services of the Expo-native reports + pie chart features (src/features/reports, piechart)
        AccountsAct,
        CategoryRepository,
        TagRepository,
        TransactionRepository,
        TransactionMapper,
        ExchangeAct,
        TrnsWithDateDivsAct,
        TrnsWithRangeAndAccFiltersAct,
        CalcTrnsIncomeExpenseAct,
        LegacyCalcTrnsIncomeExpenseAct,
        LegacyCategoryIncomeWithAccountFiltersAct,
        PlannedPaymentsLogic,
        ExportCsvUseCase,
      ),
      ...IvyAndroidApp.viewModelLayers(),
    );
  }

  /** Every `@HiltViewModel`'s dependencies (`viewModelDeps`). */
  private static viewModelLayers(): Layer.Layer<unknown>[] {
    return [
      MainViewModel.deps,
      HomeViewModel.deps,
      AccountsViewModel.deps,
      OnboardingViewModel.deps,
      DisclaimerViewModel.deps,
      EditTransactionViewModel.deps,
      TransactionsViewModel.deps,
      CategoriesViewModel.deps,
      SettingsViewModel.deps,
      PlannedPaymentsViewModel.deps,
      EditPlannedViewModel.deps,
      BalanceViewModel.deps,
      ImportViewModel.deps,
      CSVViewModel.deps,
      BudgetViewModel.deps,
      LoanViewModel.deps,
      LoanDetailsViewModel.deps,
      SearchViewModel.deps,
      FeaturesViewModel.deps,
      DriveBackupViewModel.deps,
    ].flatMap((deps) => deps());
  }
}

let starting: Promise<void> | null = null;

/**
 * NOTE(port): the process-start hook (Android creates the Application before any Activity/receiver/worker). Idempotent
 * and safe to call concurrently; awaited by the app root and by every headless entry point (background tasks) before
 * they touch the runtime.
 */
export function ensureAppRuntime(): Promise<void> {
  if (isAppRuntimeReady()) return Promise.resolve();
  if (starting == null) {
    starting = new IvyAndroidApp().onCreate().catch((e: unknown) => {
      starting = null;
      throw e;
    });
  }
  return starting;
}
