import * as Layer from 'effect/Layer';
import { appContext, Context } from '@ivy/android/content/Context';
import { setAppContext } from '@ivy/base/legacy/GlobalUtils';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import { AppStarter } from '@ivy/domain/AppStarter';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import {
  LegacyTrnsWithDateDivsAct,
  TrnsWithDateDivsAct,
} from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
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
      component(Context, AppStarter),
      // legacy Acts the Expo-native features still call through `runLegacy` (domain pass D2b ports them)
      component(
        // transactions + search, accounts / categories (D3: walletAccount, onboarding)
        AccTrnsAct,
        CalcAccBalanceAct,
        CalcAccIncomeExpenseAct,
        ExchangeAct,
        LegacyCalcTrnsIncomeExpenseAct,
        LegacyTrnsWithDateDivsAct,
        TrnsWithDateDivsAct,
        // balance
        CalcWalletBalanceAct,
        // reports + pie chart, onboarding
        AccountsAct,
        TrnsWithRangeAndAccFiltersAct,
        CalcTrnsIncomeExpenseAct,
        LegacyCategoryIncomeWithAccountFiltersAct,
        // categories, budgets
        HistoryTrnsAct,
        // main / home / accounts tabs
        HistoryWithDateDivsAct,
        UpcomingAct,
        OverdueAct,
        CalcIncomeExpenseAct,
        AccountDataAct,
      ),
    );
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
