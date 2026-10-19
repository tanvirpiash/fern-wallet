import * as Layer from 'effect/Layer';
import type { WidgetTaskHandler, WidgetTaskHandlerProps } from 'react-native-android-widget';
import { AccountsViewModel } from '@ivy/accounts/AccountsViewModel';
import { appContext, Context } from '@ivy/android/content/Context';
import { AttributionsViewModel } from '@ivy/attributions/AttributionsViewModel';
import { BalanceViewModel } from '@ivy/balance/BalanceViewModel';
import { setAppContext } from '@ivy/base/legacy/GlobalUtils';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { BudgetViewModel } from '@ivy/budgets/BudgetViewModel';
import { CategoriesViewModel } from '@ivy/categories/CategoriesViewModel';
import { ContributorsViewModel } from '@ivy/contributors/ContributorsViewModel';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DriveBackupViewModel } from '@ivy/drivebackup/ui/DriveBackupViewModel';
import { DriveAutoBackupWorker_AssistedFactory } from '@ivy/drivebackup/work/DriveAutoBackupWorker';
import { AppStarter } from '@ivy/domain/AppStarter';
import { ExchangeRatesViewModel } from '@ivy/exchangerates/ExchangeRatesViewModel';
import { FeaturesViewModel } from '@ivy/features/FeaturesViewModel';
import { CustomerJourneyCardsProvider } from '@ivy/home/customerjourney/CustomerJourneyCardsProvider';
import { HomeViewModel } from '@ivy/home/HomeViewModel';
import { CSVViewModel } from '@ivy/importdata/csv/CSVViewModel';
import { ImportViewModel } from '@ivy/importdata/csvimport/ImportViewModel';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LoanViewModel } from '@ivy/loans/loan/LoanViewModel';
import { LoanDetailsViewModel } from '@ivy/loans/loandetails/LoanDetailsViewModel';
import { MainViewModel } from '@ivy/main/MainViewModel';
import { Navigation } from '@ivy/navigation/Navigation';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { PieChartStatisticViewModel } from '@ivy/piechart/PieChartStatisticViewModel';
import { EditPlannedViewModel } from '@ivy/planned/edit/EditPlannedViewModel';
import { PlannedPaymentsViewModel } from '@ivy/planned/list/PlannedPaymentsViewModel';
import { PollViewModel } from '@ivy/poll/impl/ui/PollViewModel';
import { ReleasesViewModel } from '@ivy/releases/ReleasesViewModel';
import { ReportViewModel } from '@ivy/reports/ReportViewModel';
import { SearchViewModel } from '@ivy/search/SearchViewModel';
import { SettingsViewModel } from '@ivy/settings/SettingsViewModel';
import { EditTransactionViewModel } from '@ivy/transaction/EditTransactionViewModel';
import { TransactionsViewModel } from '@ivy/transactions/TransactionsViewModel';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { TransactionReminderWorker_AssistedFactory } from '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderWorker';
import { WalletBalanceWidgetReceiver } from '@ivy/widget/balance/WalletBalanceWidget';
import { AddTransactionWidget } from '@ivy/widget/transaction/AddTransactionWidget';
import { AddTransactionWidgetClick } from '@ivy/widget/transaction/AddTransactionWidgetClick';
import { AddTransactionWidgetCompact } from '@ivy/widget/transaction/AddTransactionWidgetCompact';
import type { AppWidgetProvider } from '@ivy/widgets/WidgetBase';
import { RootViewModel } from './RootViewModel';

/**
 * Created by iliyan on 24.02.18.
 *
 * NOTE(port): `@HiltAndroidApp class IvyAndroidApp : Application()`. There is no Application object in React Native:
 * `onCreate()` is what every process start must run before using injected code — it builds the Hilt
 * `SingletonComponent` (the app `Layer`, see `appLayer`) into the app runtime. It runs for UI starts
 * (RootActivity) and headless starts (widget task handler, expo-background-task workers) through
 * `ensureAppRuntime()`.
 *
 * `Configuration.Provider` / `HiltWorkerFactory`: WorkManager doesn't exist; workers are expo-background-task tasks
 * built through their `*_AssistedFactory` from the runtime (the factories are part of `appLayer`).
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
        Navigation,
        CustomerJourneyCardsProvider,
        TimeConverter,
        TimeProvider,
        TimeFormatter,
        DateTimePicker,
        // @AndroidEntryPoint widget receivers
        AddTransactionWidgetClick,
        WalletBalanceWidgetReceiver,
        // @HiltWorker workers
        TransactionReminderWorker_AssistedFactory,
        DriveAutoBackupWorker_AssistedFactory,
      ),
      ...IvyAndroidApp.viewModelLayers(),
    );
  }

  /** Every `@HiltViewModel`'s dependencies (`viewModelDeps`). */
  private static viewModelLayers(): Layer.Layer<unknown>[] {
    return [
      RootViewModel.deps,
      MainViewModel.deps,
      HomeViewModel.deps,
      AccountsViewModel.deps,
      OnboardingViewModel.deps,
      DisclaimerViewModel.deps,
      EditTransactionViewModel.deps,
      TransactionsViewModel.deps,
      PieChartStatisticViewModel.deps,
      CategoriesViewModel.deps,
      SettingsViewModel.deps,
      PlannedPaymentsViewModel.deps,
      EditPlannedViewModel.deps,
      BalanceViewModel.deps,
      ImportViewModel.deps,
      CSVViewModel.deps,
      ReportViewModel.deps,
      BudgetViewModel.deps,
      LoanViewModel.deps,
      LoanDetailsViewModel.deps,
      SearchViewModel.deps,
      ExchangeRatesViewModel.deps,
      FeaturesViewModel.deps,
      AttributionsViewModel.deps,
      ContributorsViewModel.deps,
      ReleasesViewModel.deps,
      PollViewModel.deps,
      DriveBackupViewModel.deps,
    ].flatMap((deps) => deps());
  }
}

let starting: Promise<void> | null = null;

/**
 * NOTE(port): the process-start hook (Android creates the Application before any Activity/receiver/worker). Idempotent
 * and safe to call concurrently; awaited by the app root and by every headless entry point (widget task handler,
 * background tasks) before they touch the runtime.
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

/**
 * NOTE(port): the manifest's `<receiver>` entries: react-native-android-widget routes every widget broadcast to this
 * single handler (registered in index.ts); it builds the runtime (headless start) and forwards to the provider.
 */
function widgetProvider(widgetName: string): AppWidgetProvider | null {
  switch (widgetName) {
    case AddTransactionWidget.widgetName:
      return new AddTransactionWidget();
    case AddTransactionWidgetCompact.widgetName:
      return new AddTransactionWidgetCompact();
    case WalletBalanceWidgetReceiver.widgetName:
      return WalletBalanceWidgetReceiver.instance();
    default:
      return null;
  }
}

export const widgetTaskHandler: WidgetTaskHandler = async (props: WidgetTaskHandlerProps) => {
  await ensureAppRuntime();
  const provider = widgetProvider(props.widgetInfo.widgetName);
  if (provider == null) {
    console.warn(`[IvyAndroidApp] unknown widget ${props.widgetInfo.widgetName}`);
    return;
  }
  await provider.onReceive(appContext, props);
};
