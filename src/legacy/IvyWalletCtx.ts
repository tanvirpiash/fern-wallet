import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { mutableStateOf } from '@ivy/compose/runtime';
import type { LazyListState } from '@ivy/compose/foundation/lazy';
import type { Category } from '@ivy/data/model/Category';
import { IvyContext } from '@ivy/design/IvyContext';
import { injectable } from '@ivy/di/Hilt';
import type { LocalDate, LocalTime } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import { MainTab } from '@ivy/legacy/data/model/MainTab';
import { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';

/** NOTE(port): Kotlin `lateinit var` read before assignment throws `UninitializedPropertyAccessException`. */
function uninitialized(name: string): never {
  throw new Error(`UninitializedPropertyAccessException: lateinit property ${name} has not been initialized`);
}

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): `android.net.Uri` -> its string form (Expo file URIs).
 */
export class IvyWalletCtx extends IvyContext {
  static readonly Tag = EffectContext.Service<IvyWalletCtx>('com.ivy.legacy.IvyWalletCtx');
  static readonly layer: Layer.Layer<IvyWalletCtx> = injectable(
    IvyWalletCtx.Tag,
    () => [] as const,
    () => new IvyWalletCtx(),
  );

  constructor() {
    super();
  }

  // ------------------------------------------ State ---------------------------------------------
  private _startDayOfMonth = 1;

  /** @deprecated Legacy code. Don't use it, please. */
  get startDayOfMonth(): number {
    return this._startDayOfMonth;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  setStartDayOfMonth(day: number): void {
    this._startDayOfMonth = day;
  }

  // ---------------------- Optimization  ----------------------------
  /** @deprecated Legacy code. Don't use it, please. */
  readonly categoryMap: Map<UUID, Category> = new Map();

  /** @deprecated Legacy code. Don't use it, please. */
  readonly accountMap: Map<UUID, Account> = new Map();
  // ---------------------- Optimization  ----------------------------

  /** @deprecated Legacy code. Don't use it, please. */
  dataBackupCompleted = false;

  /** @deprecated Legacy code. Don't use it, please. */
  initStartDayOfMonthInMemory(sharedPrefs: SharedPrefs): number {
    this._startDayOfMonth = sharedPrefs.getInt(SharedPrefs.START_DATE_OF_MONTH, 1);
    return this._startDayOfMonth;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  selectedPeriod: TimePeriod = TimePeriod.currentMonth(
    this._startDayOfMonth, // this is default value
  );

  /** @deprecated Legacy code. Don't use it, please. */
  private selectedPeriodInitialized = false;

  /** @deprecated Legacy code. Don't use it, please. */
  initSelectedPeriodInMemory(startDayOfMonth: number, forceReinitialize = false): TimePeriod {
    if (!this.selectedPeriodInitialized || forceReinitialize) {
      this.selectedPeriod = TimePeriod.currentMonth(startDayOfMonth);
      this.selectedPeriodInitialized = true;
    }

    return this.selectedPeriod;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  updateSelectedPeriodInMemory(period: TimePeriod): void {
    this.selectedPeriod = period;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  transactionsListState: LazyListState | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  categoriesListState: LazyListState | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  accountsListState: LazyListState | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  loanListState: LazyListState | null = null;

  private readonly _mainTab = mutableStateOf<MainTab>(MainTab.HOME);

  /** @deprecated Legacy code. Don't use it, please. */
  get mainTab(): MainTab {
    return this._mainTab.value;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  selectMainTab(tab: MainTab): void {
    this._mainTab.value = tab;
  }

  private _moreMenuExpanded = false;

  /** @deprecated Legacy code. Don't use it, please. */
  get moreMenuExpanded(): boolean {
    return this._moreMenuExpanded;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  setMoreMenuExpanded(expanded: boolean): void {
    this._moreMenuExpanded = expanded;
  }
  // ------------------------------------------ State ---------------------------------------------

  // Activity help -------------------------------------------------------------------------------
  private _onShowDatePicker:
    | ((
        minDate: LocalDate | null,
        maxDate: LocalDate | null,
        initialDate: LocalDate | null,
        onDatePicked: (date: LocalDate) => void,
      ) => void)
    | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  get onShowDatePicker(): (
    minDate: LocalDate | null,
    maxDate: LocalDate | null,
    initialDate: LocalDate | null,
    onDatePicked: (date: LocalDate) => void,
  ) => void {
    return this._onShowDatePicker ?? uninitialized('onShowDatePicker');
  }

  set onShowDatePicker(
    value: (
      minDate: LocalDate | null,
      maxDate: LocalDate | null,
      initialDate: LocalDate | null,
      onDatePicked: (date: LocalDate) => void,
    ) => void,
  ) {
    this._onShowDatePicker = value;
  }

  private _onShowTimePicker: ((initialTime: LocalTime | null, onDatePicked: (time: LocalTime) => void) => void) | null =
    null;

  get onShowTimePicker(): (initialTime: LocalTime | null, onDatePicked: (time: LocalTime) => void) => void {
    return this._onShowTimePicker ?? uninitialized('onShowTimePicker');
  }

  set onShowTimePicker(value: (initialTime: LocalTime | null, onDatePicked: (time: LocalTime) => void) => void) {
    this._onShowTimePicker = value;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  datePicker(
    minDate: LocalDate | null = null,
    maxDate: LocalDate | null = null,
    initialDate: LocalDate | null,
    onDatePicked: (date: LocalDate) => void,
  ): void {
    this.onShowDatePicker(minDate, maxDate, initialDate, onDatePicked);
  }

  /** @deprecated Legacy code. Don't use it, please. */
  timePicker(initialTime: LocalTime | null, onTimePicked: (time: LocalTime) => void): void {
    this.onShowTimePicker(initialTime, onTimePicked);
  }
  // Activity help -------------------------------------------------------------------------------

  // Billing -------------------------------------------------------------------------------------
  /** @deprecated Legacy code. Don't use it, please. */
  isPremium = true; // if (BuildConfig.DEBUG) Constants.PREMIUM_INITIAL_VALUE_DEBUG else false
  // Billing -------------------------------------------------------------------------------------

  private _googleSignIn: ((idTokenResult: (idToken: string | null) => void) => void) | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  get googleSignIn(): (idTokenResult: (idToken: string | null) => void) => void {
    return this._googleSignIn ?? uninitialized('googleSignIn');
  }

  set googleSignIn(value: (idTokenResult: (idToken: string | null) => void) => void) {
    this._googleSignIn = value;
  }

  private _createNewFile: ((fileName: string, onCreated: (uri: string) => void) => void) | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  get createNewFile(): (fileName: string, onCreated: (uri: string) => void) => void {
    return this._createNewFile ?? uninitialized('createNewFile');
  }

  set createNewFile(value: (fileName: string, onCreated: (uri: string) => void) => void) {
    this._createNewFile = value;
  }

  private _openFile: ((onOpened: (uri: string) => void) => void) | null = null;

  /** @deprecated Legacy code. Don't use it, please. */
  get openFile(): (onOpened: (uri: string) => void) => void {
    return this._openFile ?? uninitialized('openFile');
  }

  set openFile(value: (onOpened: (uri: string) => void) => void) {
    this._openFile = value;
  }

  // Testing --------------------------------------------------------------------------------------
  /** @deprecated Legacy code. Don't use it, please. */
  reset(): void {
    this._mainTab.value = MainTab.HOME;
    this._startDayOfMonth = 1;
    this.isPremium = true;
    this.transactionsListState = null;
    this.categoriesListState = null;
    this.accountsListState = null;
  }
}
