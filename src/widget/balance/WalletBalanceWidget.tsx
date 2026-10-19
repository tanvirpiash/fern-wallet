import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import {
  getWidgetInfo,
  requestWidgetUpdateById,
  type WidgetInfo,
  type WidgetRepresentation,
} from 'react-native-android-widget';
import { appContext, type Context } from '@ivy/android/content/Context';
import {
  booleanPreferencesKey,
  type DataStore,
  dataStoreOf,
  doublePreferencesKey,
  type MutablePreferences,
  stringPreferencesKey,
} from '@ivy/androidx/datastore/preferences';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { appRuntime, runPromise } from '@ivy/di/AppRuntime';
import { injectable } from '@ivy/di/Hilt';
import { AppStarter } from '@ivy/domain/AppStarter';
import { DecimalFormat } from '@ivy/java/text';
import { type Job, MainScope } from '@ivy/kotlin/coroutines';
import { Unit } from '@ivy/kotlin/Kotlin';
import { toCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { toRange } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { shortenAmount } from '@ivy/legacy/utils/AmountFormatting';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { SettingsAct } from '@ivy/wallet/domain/action/settings/SettingsAct';
import { CalcIncomeExpenseAct } from '@ivy/wallet/domain/action/wallet/CalcIncomeExpenseAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { addTransactionIntentUri } from '@ivy/wallet/IvyAppStarter';
import { AppWidgetProvider, type RenderWidget, WidgetBase } from '@ivy/widgets/WidgetBase';
import { WalletBalanceWidgetContent } from './WalletBalanceWidgetContent';

export const THOUSAND = 1000;

export const PrefsKey = {
  APP_LOCKED: 'appLocked',
  BALANCE: 'balance_v2',
  CURRENCY: 'currency',
  INCOME: 'income_v2',
  EXPENSE: 'expense_v2',
} as const;

/**
 * NOTE(port): Glance `PreferencesGlanceStateDefinition` — one preferences DataStore per widget instance
 * (`GlanceId` -> the react-native-android-widget `widgetId`).
 */
function glanceState(context: Context, glanceId: number): DataStore {
  return dataStoreOf(context, `glance_${WalletBalanceWidgetReceiver.widgetName}_${glanceId}`);
}

/**
 * NOTE(port): Glance `updateAppWidgetState(context, PreferencesGlanceStateDefinition, id) { pref ->
 * pref.toMutablePreferences().apply { … } }` -> a DataStore edit (which already hands out the mutable copy).
 */
function updateAppWidgetState(
  context: Context,
  glanceId: number,
  update: (pref: MutablePreferences) => void,
): Effect.Effect<void> {
  return Effect.asVoid(glanceState(context, glanceId).edit(update));
}

/**
 * NOTE(port): `GlanceAppWidget` -> react-native-android-widget rendering. `provideContent { … }` becomes
 * `provideGlance` returning the widget JSX for the instance's current Glance state.
 */
export class WalletBalanceWidget {
  constructor(private readonly getAppStarter: () => AppStarter) {}

  /** NOTE(port): `@Composable` + `remember(balance)` — a plain function (widget renders aren't recomposed). */
  formatBalance(balance: number): string {
    const formattedBalance =
      Math.abs(balance) < THOUSAND ? new DecimalFormat('###,###.##').format(balance) : shortenAmount(balance);
    return formattedBalance;
  }

  provideGlance(context: Context, id: number): Effect.Effect<WidgetRepresentation> {
    return Effect.gen({ self: this }, function* () {
      const prefs = yield* glanceState(context, id).first(); // currentState<Preferences>()
      const appLocked = prefs.get(booleanPreferencesKey(PrefsKey.APP_LOCKED)) ?? false;
      const balance = prefs.get(doublePreferencesKey(PrefsKey.BALANCE)) ?? 0.0;
      const currency = prefs.get(stringPreferencesKey(PrefsKey.CURRENCY)) ?? 'USD';
      const income = prefs.get(doublePreferencesKey(PrefsKey.INCOME)) ?? 0.0;
      const expense = prefs.get(doublePreferencesKey(PrefsKey.EXPENSE)) ?? 0.0;

      // NOTE(port): the click lambdas (`getAppStarter().addTransactionStart(type)` / `.defaultStart()`) are
      // `OPEN_URI` click actions to the same deep links (see AddTransactionWidgetClick.Setup).
      return WalletBalanceWidgetContent({
        appLocked: appLocked,
        balance: this.formatBalance(balance),
        currency: currency,
        income: shortenAmount(income),
        expense: shortenAmount(expense),
        onIncomeClick: {
          clickAction: 'OPEN_URI',
          clickActionData: { uri: addTransactionIntentUri(TransactionType.INCOME) },
        },
        onExpenseClick: {
          clickAction: 'OPEN_URI',
          clickActionData: { uri: addTransactionIntentUri(TransactionType.EXPENSE) },
        },
        onTransferClick: {
          clickAction: 'OPEN_URI',
          clickActionData: { uri: addTransactionIntentUri(TransactionType.TRANSFER) },
        },
        onWidgetClick: { clickAction: 'OPEN_URI', clickActionData: { uri: this.getAppStarter().getRootIntent() } },
      });
    });
  }

  /** `glanceAppWidget.update(context, glanceId)` */
  update(context: Context, glanceId: number): Effect.Effect<void> {
    return Effect.promise(() =>
      requestWidgetUpdateById({
        widgetName: WalletBalanceWidgetReceiver.widgetName,
        widgetId: glanceId,
        renderWidget: () => runPromise(this.provideGlance(context, glanceId)),
      }),
    );
  }
}

/**
 * NOTE(port): `@AndroidEntryPoint class WalletBalanceWidgetReceiver : GlanceAppWidgetReceiver()` (react-native-android-widget
 * provider `WalletBalanceWidget`, app.json). Hilt field injection (`@Inject lateinit var …`) -> constructor injection;
 * the task handler gets the singleton from the app runtime (`WalletBalanceWidgetReceiver.instance()`).
 */
export class WalletBalanceWidgetReceiver extends AppWidgetProvider {
  static readonly Tag = EffectContext.Service<WalletBalanceWidgetReceiver>(
    'com.ivy.widget.balance.WalletBalanceWidgetReceiver',
  );
  static readonly layer: Layer.Layer<WalletBalanceWidgetReceiver> = injectable(
    WalletBalanceWidgetReceiver.Tag,
    () =>
      [
        AppStarter,
        CalcWalletBalanceAct,
        SettingsAct,
        AccountsAct,
        CalcIncomeExpenseAct,
        IvyWalletCtx,
        SharedPrefs,
        TimeProvider,
        TimeConverter,
      ] as const,
    (
      appStarter,
      walletBalanceAct,
      settingsAct,
      accountsAct,
      calcIncomeExpenseAct,
      ivyContext,
      sharedPrefs,
      timeProvider,
      timeConverter,
    ) =>
      new WalletBalanceWidgetReceiver(
        appStarter,
        walletBalanceAct,
        settingsAct,
        accountsAct,
        calcIncomeExpenseAct,
        ivyContext,
        sharedPrefs,
        timeProvider,
        timeConverter,
      ),
  );

  static readonly widgetName = 'WalletBalanceWidget';

  // companion object
  static updateBroadcast(context: Context): void {
    WidgetBase.updateBroadcast(context, WalletBalanceWidgetReceiver);
  }

  /**
   * NOTE(port): what an `ACTION_APPWIDGET_UPDATE` broadcast (`refreshWidget` / `updateBroadcast`) does for one
   * instance: `onUpdate` -> `updateData` (reload the Glance state) -> render. Needs the app runtime (callers run in
   * the app or in the widget task handler, which builds it first).
   */
  static readonly renderWidget = (widgetInfo: WidgetInfo): Promise<WidgetRepresentation> => {
    const receiver = WalletBalanceWidgetReceiver.instance();
    return runPromise(
      Effect.gen(function* () {
        yield* receiver.loadData(appContext);
        return yield* receiver.glanceAppWidget.provideGlance(appContext, widgetInfo.widgetId);
      }),
    );
  };

  /** NOTE(port): the Android-instantiated receiver -> the runtime singleton. */
  static instance(): WalletBalanceWidgetReceiver {
    return appRuntime().runSync(Effect.service(WalletBalanceWidgetReceiver.Tag));
  }

  readonly glanceAppWidget: WalletBalanceWidget = new WalletBalanceWidget(() => this.appStarter);
  private readonly coroutineScope = MainScope('WalletBalanceWidgetReceiver');

  constructor(
    private readonly appStarter: AppStarter,
    private readonly walletBalanceAct: CalcWalletBalanceAct,
    private readonly settingsAct: SettingsAct,
    private readonly accountsAct: AccountsAct,
    private readonly calcIncomeExpenseAct: CalcIncomeExpenseAct,
    private readonly ivyContext: IvyWalletCtx,
    private readonly sharedPrefs: SharedPrefs,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  /**
   * NOTE(port): `GlanceAppWidgetReceiver.onUpdate` renders the current Glance state (`super.onUpdate`), then
   * `updateData` reloads it. The returned promise waits for `updateData` so a headless widget task stays alive.
   */
  override async onUpdate(context: Context, widgetInfo: WidgetInfo, renderWidget: RenderWidget): Promise<void> {
    renderWidget(await runPromise(this.glanceAppWidget.provideGlance(context, widgetInfo.widgetId)));
    await runPromise(this.updateData(context).join());
  }

  private updateData(context: Context): Job {
    return this.coroutineScope.launch(
      Effect.gen({ self: this }, function* () {
        const glanceIds = yield* this.loadData(context);
        for (const it of glanceIds) {
          yield* this.glanceAppWidget.update(context, it);
        }
      }),
    );
  }

  /**
   * NOTE(port): the data part of Kotlin `updateData` (computes and stores the Glance state of every instance);
   * split out so `renderWidget` can reuse it without re-requesting widget updates. Returns the glance ids.
   */
  private loadData(context: Context): Effect.Effect<readonly number[]> {
    return Effect.gen({ self: this }, function* () {
      const settings = yield* this.settingsAct.invoke(Unit);
      const appLocked = yield* ioThread(() =>
        Effect.sync(() => this.sharedPrefs.getBoolean(SharedPrefs.APP_LOCK_ENABLED, false)),
      );
      const currency = settings.baseCurrency;
      const balance = yield* this.walletBalanceAct.invoke(CalcWalletBalanceAct.Input({ baseCurrency: currency }));
      const accounts = yield* this.accountsAct.invoke(Unit);
      const period = this.ivyContext.selectedPeriod;
      const incomeExpense = yield* this.calcIncomeExpenseAct.invoke(
        CalcIncomeExpenseAct.Input({
          baseCurrency: settings.baseCurrency,
          accounts: accounts,
          range: toCloseTimeRange(
            toRange(period, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider),
          ),
        }),
      );

      // GlanceAppWidgetManager(context).getGlanceIds(WalletBalanceWidget::class.java)
      const glanceIds = (yield* Effect.promise(() => getWidgetInfo(WalletBalanceWidgetReceiver.widgetName))).map(
        (it) => it.widgetId,
      );
      for (const it of glanceIds) {
        yield* updateAppWidgetState(context, it, (pref) => {
          pref.set(booleanPreferencesKey(PrefsKey.APP_LOCKED), appLocked);
          pref.set(doublePreferencesKey(PrefsKey.BALANCE), balance.toDouble());
          pref.set(stringPreferencesKey(PrefsKey.CURRENCY), currency);
          pref.set(doublePreferencesKey(PrefsKey.INCOME), incomeExpense.income.toDouble());
          pref.set(doublePreferencesKey(PrefsKey.EXPENSE), incomeExpense.expense.toDouble());
        });
      }
      return glanceIds;
    });
  }
}
