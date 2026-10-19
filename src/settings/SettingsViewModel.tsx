import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';
import { Context } from '@ivy/android/content/Context';
import { refreshWidget } from '@ivy/base/legacy/GlobalUtils';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { Theme } from '@ivy/base/legacy/Theme';
import { LaunchedEffect, mutableIntStateOf, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { WriteSettingsDao } from '@ivy/data/db/dao/write/WriteSettingsDao';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { RootScreen } from '@ivy/domain/RootScreen';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import { Unit } from '@ivy/kotlin/Kotlin';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { UpdateSettingsAct } from '@ivy/legacy/domain/action/settings/UpdateSettingsAct';
import { getISOFormattedDateTime, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { ioThread, uiThread } from '@ivy/legacy/utils/MVVMExt';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { StartDayOfMonthAct } from '@ivy/wallet/domain/action/global/StartDayOfMonthAct';
import { UpdateStartDayOfMonthAct } from '@ivy/wallet/domain/action/global/UpdateStartDayOfMonthAct';
import { SettingsAct } from '@ivy/wallet/domain/action/settings/SettingsAct';
import { WalletBalanceWidgetReceiver } from '@ivy/widget/balance/WalletBalanceWidget';
import type { SettingsEvent } from './SettingsEvent';
import { SettingsState } from './SettingsState';

/** NOTE(port): `Build.VERSION_CODES.TIRAMISU` */
const TIRAMISU = 33;

/** NOTE(port): `Build.VERSION.SDK_INT` */
function sdkInt(): number {
  return Platform.OS === 'android' ? Number(Platform.Version) : 0;
}

/** @Stable @SuppressLint("StaticFieldLeak") @HiltViewModel */
export class SettingsViewModel extends ComposeViewModel<SettingsState, SettingsEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        SettingsDao,
        IvyWalletCtx,
        LogoutLogic,
        SharedPrefs,
        BackupDataUseCase,
        StartDayOfMonthAct,
        UpdateStartDayOfMonthAct,
        SyncExchangeRatesUseCase,
        SettingsAct,
        UpdateSettingsAct,
        WriteSettingsDao,
        ExportCsvUseCase,
        Context,
      ] as const,
    (
      settingsDao,
      ivyContext,
      logoutLogic,
      sharedPrefs,
      backupDataUseCase,
      startDayOfMonthAct,
      updateStartDayOfMonthAct,
      syncExchangeRatesUseCase,
      settingsAct,
      updateSettingsAct,
      settingsWriter,
      exportCsvUseCase,
      context,
    ) =>
      new SettingsViewModel(
        settingsDao,
        ivyContext,
        logoutLogic,
        sharedPrefs,
        backupDataUseCase,
        startDayOfMonthAct,
        updateStartDayOfMonthAct,
        syncExchangeRatesUseCase,
        settingsAct,
        updateSettingsAct,
        settingsWriter,
        exportCsvUseCase,
        context,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    SettingsDao,
    IvyWalletCtx,
    LogoutLogic,
    SharedPrefs,
    BackupDataUseCase,
    StartDayOfMonthAct,
    UpdateStartDayOfMonthAct,
    SyncExchangeRatesUseCase,
    SettingsAct,
    UpdateSettingsAct,
    WriteSettingsDao,
    ExportCsvUseCase,
    Context,
  ]);

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly ivyContext: IvyWalletCtx,
    private readonly logoutLogic: LogoutLogic,
    private readonly sharedPrefs: SharedPrefs,
    private readonly backupDataUseCase: BackupDataUseCase,
    private readonly startDayOfMonthAct: StartDayOfMonthAct,
    private readonly updateStartDayOfMonthAct: UpdateStartDayOfMonthAct,
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
    private readonly settingsAct: SettingsAct,
    private readonly updateSettingsAct: UpdateSettingsAct,
    private readonly settingsWriter: WriteSettingsDao,
    private readonly exportCsvUseCase: ExportCsvUseCase,
    /** @ApplicationContext */
    private readonly context: Context,
  ) {
    super();
  }

  private readonly currencyCode = mutableStateOf('');
  private readonly name = mutableStateOf('');
  private readonly currentTheme = mutableStateOf<Theme>(Theme.AUTO);
  private readonly lockApp = mutableStateOf(false);
  private readonly showNotifications = mutableStateOf(true);
  private readonly hideCurrentBalance = mutableStateOf(false);
  private readonly hideIncome = mutableStateOf(false);
  private readonly treatTransfersAsIncomeExpense = mutableStateOf(false);
  private readonly startDateOfMonth = mutableIntStateOf(1);
  private readonly progressState = mutableStateOf(false);

  /** @Composable */
  override uiState(): SettingsState {
    LaunchedEffect([], () => this.onStart());

    return SettingsState({
      currencyCode: this.getCurrencyCode(),
      name: this.getName(),
      currentTheme: this.getCurrentTheme(),
      lockApp: this.getLockApp(),
      showNotifications: this.getShowNotifications(),
      hideCurrentBalance: this.getHideCurrentBalance(),
      treatTransfersAsIncomeExpense: this.getTreatTransfersAsIncomeExpense(),
      startDateOfMonth: this.getStartDateOfMonth(),
      progressState: this.getProgressState(),
      hideIncome: this.getHideIncome(),
      languageOptionVisible: this.isLanguageOptionVisible(),
    });
  }

  private onStart(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.initializeCurrency();
      yield* this.initializeName();
      yield* this.initializeCurrentTheme();
      this.initializeLockApp();
      this.initializeShowNotifications();
      this.initializeHideCurrentBalance();
      this.initializeHideIncome();
      this.initializeTransfersAsIncomeExpense();
      yield* this.initializeStartDateOfMonth();
    });
  }

  private initializeCurrency(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const settings = yield* ioThread(() => this.settingsDao.findFirst());

      this.currencyCode.value = settings.currency;
    });
  }

  private initializeName(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const settings = yield* ioThread(() => this.settingsDao.findFirst());

      this.name.value = settings.name;
    });
  }

  private initializeCurrentTheme(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.currentTheme.value = (yield* this.settingsAct.invoke(Unit)).theme;
    });
  }

  private initializeLockApp(): void {
    this.lockApp.value = this.sharedPrefs.getBoolean(SharedPrefs.APP_LOCK_ENABLED, false);
  }

  private initializeShowNotifications(): void {
    this.showNotifications.value = this.sharedPrefs.getBoolean(SharedPrefs.SHOW_NOTIFICATIONS, true);
  }

  private initializeHideCurrentBalance(): void {
    this.hideCurrentBalance.value = this.sharedPrefs.getBoolean(SharedPrefs.HIDE_CURRENT_BALANCE, false);
  }

  private initializeHideIncome(): void {
    this.hideIncome.value = this.sharedPrefs.getBoolean(SharedPrefs.HIDE_INCOME, false);
  }

  private initializeTransfersAsIncomeExpense(): void {
    this.treatTransfersAsIncomeExpense.value = this.sharedPrefs.getBoolean(
      SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE,
      false,
    );
  }

  private initializeStartDateOfMonth(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.startDateOfMonth.value = yield* this.startDayOfMonthAct.invoke(Unit);
    });
  }

  /** @Composable */
  private getCurrencyCode(): string {
    return this.currencyCode.value;
  }

  /** @Composable */
  private getName(): string {
    return this.name.value;
  }

  /** @Composable */
  private getCurrentTheme(): Theme {
    return this.currentTheme.value;
  }

  /** @Composable */
  private getLockApp(): boolean {
    return this.lockApp.value;
  }

  /** @Composable */
  private getShowNotifications(): boolean {
    return this.showNotifications.value;
  }

  /** @Composable */
  private getHideCurrentBalance(): boolean {
    return this.hideCurrentBalance.value;
  }

  /** @Composable */
  private getHideIncome(): boolean {
    return this.hideIncome.value;
  }

  /** @Composable */
  private getTreatTransfersAsIncomeExpense(): boolean {
    return this.treatTransfersAsIncomeExpense.value;
  }

  /** @Composable */
  private getStartDateOfMonth(): string {
    return this.startDateOfMonth.value.toString();
  }

  /** @Composable */
  private getProgressState(): boolean {
    return this.progressState.value;
  }

  private isLanguageOptionVisible(): boolean {
    return sdkInt() >= TIRAMISU;
  }

  override onEvent(event: SettingsEvent): void {
    switch (event._tag) {
      case 'SetCurrency':
        this.setCurrency(event.newCurrency);
        break;
      case 'SetName':
        this.setName(event.newName);
        break;
      case 'ExportToCsv':
        this.exportToCSV(event.rootScreen);
        break;
      case 'BackupData':
        this.exportToZip(event.rootScreen);
        break;
      case 'SwitchTheme':
        this.switchTheme();
        break;
      case 'SetLockApp':
        this.setLockApp(event.lockApp);
        break;
      case 'SetShowNotifications':
        this.setShowNotifications(event.showNotifications);
        break;
      case 'SetHideCurrentBalance':
        this.setHideCurrentBalance(event.hideCurrentBalance);
        break;

      case 'SetHideIncome':
        this.setHideIncome(event.hideIncome);
        break;

      case 'SetTransfersAsIncomeExpense':
        this.setTransfersAsIncomeExpense(event.treatTransfersAsIncomeExpense);
        break;

      case 'SetStartDateOfMonth':
        this.setStartDateOfMonth(event.startDate);
        break;

      case 'DeleteCloudUserData':
        this.deleteCloudUserData();
        break;
      case 'DeleteAllUserData':
        this.deleteAllUserData();
        break;
      case 'SwitchLanguage':
        this.switchLanguage();
        break;
    }
  }

  private setCurrency(newCurrency: string): void {
    this.currencyCode.value = newCurrency;

    this.viewModelScope.launch(
      ioThread(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.settingsWriter.save({
            ...(yield* this.settingsDao.findFirst()),
            currency: newCurrency,
          });
          const assetCode = AssetCode.from(newCurrency);
          if (Result.isSuccess(assetCode)) {
            yield* this.syncExchangeRatesUseCase.sync(assetCode.success);
          }
        }),
      ),
    );
  }

  private setName(newName: string): void {
    this.name.value = newName;

    this.viewModelScope.launch(
      ioThread(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.settingsWriter.save({
            ...(yield* this.settingsDao.findFirst()),
            name: newName,
          });
        }),
      ),
    );
  }

  private exportToCSV(rootScreen: RootScreen): void {
    this.ivyContext.createNewFile(`IvyWalletExport_${getISOFormattedDateTime(timeNowUTC())}.csv`, (fileUri) => {
      this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          yield* this.exportCsvUseCase.exportToFile(/* outputFile = */ fileUri);

          rootScreen.shareCSVFile(/* fileUri = */ fileUri);
        }),
      );
    });
  }

  private exportToZip(rootScreen: RootScreen): void {
    this.ivyContext.createNewFile(`IvyWalletBackup_${getISOFormattedDateTime(timeNowUTC())}.zip`, (fileUri) => {
      // viewModelScope.launch(Dispatchers.IO)
      this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          this.progressState.value = true;
          yield* this.backupDataUseCase.exportToFile(/* zipFileUri = */ fileUri);
          this.progressState.value = false;

          this.sharedPrefs.putBoolean(SharedPrefs.DATA_BACKUP_COMPLETED, true);
          this.ivyContext.dataBackupCompleted = true;

          yield* uiThread(() =>
            Effect.sync(() => {
              rootScreen.shareZipFile(/* fileUri = */ fileUri);
            }),
          );
        }),
      );
    });
  }

  private switchTheme(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const settings = yield* this.settingsAct.getSettingsWithNextTheme();
        yield* this.updateSettingsAct.invoke(settings);
        this.ivyContext.switchTheme(settings.theme);
        this.currentTheme.value = settings.theme;
      }),
    );
  }

  private setLockApp(lock: boolean): void {
    this.lockApp.value = lock;

    this.viewModelScope.launch(
      Effect.sync(() => {
        this.sharedPrefs.putBoolean(SharedPrefs.APP_LOCK_ENABLED, lock);
        refreshWidget(WalletBalanceWidgetReceiver);
      }),
    );
  }

  private setShowNotifications(notificationsShow: boolean): void {
    this.showNotifications.value = notificationsShow;

    this.viewModelScope.launch(
      Effect.sync(() => {
        this.sharedPrefs.putBoolean(SharedPrefs.SHOW_NOTIFICATIONS, notificationsShow);
      }),
    );
  }

  private setHideCurrentBalance(hideBalance: boolean): void {
    this.hideCurrentBalance.value = hideBalance;

    this.viewModelScope.launch(
      Effect.sync(() => {
        this.sharedPrefs.putBoolean(SharedPrefs.HIDE_CURRENT_BALANCE, hideBalance);
      }),
    );
  }

  private setHideIncome(isHideIncome: boolean): void {
    this.hideIncome.value = isHideIncome;

    this.viewModelScope.launch(
      Effect.sync(() => {
        this.sharedPrefs.putBoolean(SharedPrefs.HIDE_INCOME, isHideIncome);
      }),
    );
  }

  private setTransfersAsIncomeExpense(setTransfersAsIncomeExpense: boolean): void {
    this.treatTransfersAsIncomeExpense.value = setTransfersAsIncomeExpense;

    this.viewModelScope.launch(
      Effect.sync(() => {
        this.sharedPrefs.putBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, this.treatTransfersAsIncomeExpense.value);
      }),
    );
  }

  private setStartDateOfMonth(startDate: number): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const res = yield* this.updateStartDayOfMonthAct.invoke(startDate);
        switch (res._tag) {
          case 'Err':
            break;
          case 'Ok':
            this.startDateOfMonth.value = res.data;
            break;
        }
      }),
    );
  }

  private deleteCloudUserData(): void {
    this.viewModelScope.launch(
      Effect.sync(() => {
        this.cloudLogout();
      }),
    );
  }

  private cloudLogout(): void {
    this.viewModelScope.launch(this.logoutLogic.cloudLogout());
  }

  private deleteAllUserData(): void {
    this.viewModelScope.launch(
      Effect.sync(() => {
        this.logout();
      }),
    );
  }

  private logout(): void {
    this.viewModelScope.launch(this.logoutLogic.logout());
  }

  /**
   * NOTE(port): `Intent(Settings.ACTION_APP_LOCALE_SETTINGS)` + `FLAG_ACTIVITY_NEW_TASK` +
   * `Uri.fromParts("package", packageName, null)` → expo-intent-launcher.
   */
  private switchLanguage(): void {
    if (sdkInt() >= TIRAMISU) {
      IntentLauncher.startActivityAsync('android.settings.APP_LOCALE_SETTINGS', {
        flags: 0x10000000, // Intent.FLAG_ACTIVITY_NEW_TASK
        data: `package:${this.context.packageName}`,
      }).catch((e: unknown) => console.error(e));
    }
  }
}
