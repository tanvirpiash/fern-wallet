import * as Layer from 'effect/Layer';
import { appContext, Context } from '@ivy/android/content/Context';
import { setAppContext } from '@ivy/base/legacy/GlobalUtils';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { AppStarter } from '@ivy/domain/AppStarter';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { CSVViewModel } from '@ivy/importdata/csv/CSVViewModel';
import { ImportViewModel } from '@ivy/importdata/csvimport/ImportViewModel';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PlannedPaymentsGenerator } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsGenerator';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { UpdateStartDayOfMonthAct } from '@ivy/wallet/domain/action/global/UpdateStartDayOfMonthAct';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TagMapper } from '@ivy/data/repository/mapper/TagMapper';
import { ExchangeRatesLogic } from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { AllTrnsAct } from '@ivy/wallet/domain/action/transaction/AllTrnsAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import {
  LegacyTrnsWithDateDivsAct,
  TrnsWithDateDivsAct,
} from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import { WalletCategoryLogic } from '@ivy/wallet/domain/deprecated/logic/WalletCategoryLogic';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { CalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { HistoryTrnsAct } from '@ivy/wallet/domain/action/transaction/HistoryTrnsAct';
import { HistoryWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/HistoryWithDateDivsAct';
import { UpcomingAct } from '@ivy/wallet/domain/action/viewmodel/home/UpcomingAct';
import { OverdueAct } from '@ivy/wallet/domain/action/viewmodel/home/OverdueAct';
import { CalcIncomeExpenseAct } from '@ivy/wallet/domain/action/wallet/CalcIncomeExpenseAct';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';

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
        TimeConverter,
        TimeProvider,
        TimeFormatter,
        DateTimePicker,
        // legacy services the migrated features call through `runLegacy` (Settings; Drive backup: BackupDataUseCase)
        LogoutLogic,
        BackupDataUseCase,
        ExportCsvUseCase,
        UpdateStartDayOfMonthAct,
        // NOTE(port): the `@AndroidEntryPoint` widget receivers are gone: widgets removed (user, 2026-10-20).
        // Legacy services Expo-native features call through `runLegacy` (planned payments)
        PlannedPaymentsLogic,
        PlannedPaymentsGenerator,
        CategoryCreator,
        AccountCreator,
      ),
      // legacy services the Expo-native transactions + search features call through `runLegacy`
      component(
        AccountRepository,
        CategoryRepository,
        TagRepository,
        TransactionMapper,
        AccountCreator,
        CategoryCreator,
        PlannedPaymentsLogic,
        WalletAccountLogic,
        WalletCategoryLogic,
        AccTrnsAct,
        CalcAccBalanceAct,
        CalcAccIncomeExpenseAct,
        ExchangeAct,
        AllTrnsAct,
        LegacyCalcTrnsIncomeExpenseAct,
        LegacyTrnsWithDateDivsAct,
        TrnsWithDateDivsAct,
        // Expo-native features call these through `runLegacy` (features/loans, features/balance)
        LoanTransactionsLogic,
        TransactionRepository,
        CalcWalletBalanceAct,
        // `runLegacy` services of the Expo-native reports + pie chart features (src/features/reports, piechart)
        AccountsAct,
        TrnsWithRangeAndAccFiltersAct,
        CalcTrnsIncomeExpenseAct,
        LegacyCategoryIncomeWithAccountFiltersAct,
        ExportCsvUseCase,
        // legacy services the migrated features call through `runLegacy` (categories, budgets)
        HistoryTrnsAct,
        // `runLegacy` services of the Expo-native main / home / accounts tabs (src/features/home, accounts, main)
        HistoryWithDateDivsAct,
        UpcomingAct,
        OverdueAct,
        CalcIncomeExpenseAct,
        AccountDataAct,
      ),
      // legacy services the Expo-native edit transaction screen calls through `runLegacy`
      // (src/features/transactions/edit/logic/legacy.ts)
      component(
        LoanTransactionsLogic,
        PlannedPaymentsLogic,
        CategoryCreator,
        AccountCreator,
        ExchangeRatesLogic,
        TagRepository,
        TagMapper,
        DateTimePicker,
        IvyWalletCtx,
        TimeConverter,
        TimeProvider,
        TimeFormatter,
      ),
      ...IvyAndroidApp.viewModelLayers(),
    );
  }

  /** Every `@HiltViewModel`'s dependencies (`viewModelDeps`). */
  private static viewModelLayers(): Layer.Layer<unknown>[] {
    return [OnboardingViewModel.deps, ImportViewModel.deps, CSVViewModel.deps].flatMap((deps) => deps());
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
