import * as Effect from 'effect/Effect';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import {
  LaunchedEffect,
  mutableDoubleStateOf,
  mutableIntStateOf,
  mutableStateOf,
  type MutableState,
} from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { Unit } from '@ivy/kotlin/Kotlin';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import { toRange, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { BaseCurrencyAct } from '@ivy/wallet/domain/action/settings/BaseCurrencyAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import type { BalanceEvent } from './BalanceEvent';
import { BalanceState } from './BalanceState';

// @Stable
// @HiltViewModel
export class BalanceViewModel extends ComposeViewModel<BalanceState, BalanceEvent> {
  static readonly make = viewModelFactory(
    () =>
      [PlannedPaymentsLogic, IvyWalletCtx, BaseCurrencyAct, CalcWalletBalanceAct, TimeProvider, TimeConverter] as const,
    (plannedPaymentsLogic, ivyContext, baseCurrencyAct, calcWalletBalanceAct, timeProvider, timeConverter) =>
      new BalanceViewModel(
        plannedPaymentsLogic,
        ivyContext,
        baseCurrencyAct,
        calcWalletBalanceAct,
        timeProvider,
        timeConverter,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    PlannedPaymentsLogic,
    IvyWalletCtx,
    BaseCurrencyAct,
    CalcWalletBalanceAct,
    TimeProvider,
    TimeConverter,
  ]);

  // NOTE(port): initialized in the constructor (it reads the injected `ivyContext`).
  private readonly period: MutableState<TimePeriod>;
  private readonly baseCurrencyCode = mutableStateOf('');
  private readonly currentBalance = mutableDoubleStateOf(0.0);
  private readonly plannedPaymentsAmount = mutableDoubleStateOf(0.0);
  private readonly balanceAfterPlannedPayments = mutableDoubleStateOf(0.0);
  private readonly numberOfMonthsAhead = mutableIntStateOf(1);

  constructor(
    private readonly plannedPaymentsLogic: PlannedPaymentsLogic,
    private readonly ivyContext: IvyWalletCtx,
    private readonly baseCurrencyAct: BaseCurrencyAct,
    private readonly calcWalletBalanceAct: CalcWalletBalanceAct,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
    this.period = mutableStateOf(ivyContext.selectedPeriod);
  }

  /** @Composable */
  override uiState(): BalanceState {
    LaunchedEffect([Unit], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return BalanceState({
      period: this.period.value,
      balanceAfterPlannedPayments: this.balanceAfterPlannedPayments.value,
      currentBalance: this.currentBalance.value,
      baseCurrencyCode: this.baseCurrencyCode.value,
      plannedPaymentsAmount: this.plannedPaymentsAmount.value,
    });
  }

  override onEvent(event: BalanceEvent): void {
    switch (event._tag) {
      case 'OnNextMonth':
        this.nextMonth();
        break;
      case 'OnSetPeriod':
        this.setTimePeriod(event.timePeriod);
        break;
      case 'OnPreviousMonth':
        this.previousMonth();
        break;
    }
  }

  private start(timePeriod: TimePeriod = this.ivyContext.selectedPeriod): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.baseCurrencyCode.value = yield* this.baseCurrencyAct.invoke(Unit);
        this.period.value = timePeriod;

        this.currentBalance.value = (yield* this.calcWalletBalanceAct.invoke(
          CalcWalletBalanceAct.Input({ baseCurrency: this.baseCurrencyCode.value }),
        )).toDouble();

        this.plannedPaymentsAmount.value = yield* ioThread(() =>
          Effect.map(
            this.plannedPaymentsLogic.plannedPaymentsAmountFor(
              toRange(timePeriod, this.ivyContext.startDayOfMonth, this.timeConverter, this.timeProvider),
              // + positive if Income > Expenses else - negative
            ),
            (it) => it * (this.numberOfMonthsAhead.value >= 0 ? this.numberOfMonthsAhead.value : 1.0),
          ),
        );
        this.balanceAfterPlannedPayments.value = this.currentBalance.value + this.plannedPaymentsAmount.value;
      }),
    );
  }

  private setTimePeriod(timePeriod: TimePeriod): void {
    this.start(timePeriod);
  }

  private nextMonth(): void {
    const month = this.period.value.month;
    const year = this.period.value.year ?? dateNowUTC().year();
    this.numberOfMonthsAhead.value += 1;
    if (month != null) {
      this.start(incrementMonthPeriod(month, this.ivyContext, 1, year));
    }
  }

  private previousMonth(): void {
    const month = this.period.value.month;
    const year = this.period.value.year ?? dateNowUTC().year();
    this.numberOfMonthsAhead.value -= 1;
    if (month != null) {
      this.start(incrementMonthPeriod(month, this.ivyContext, -1, year));
    }
  }
}
