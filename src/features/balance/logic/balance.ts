/**
 * The Balance screen's numbers (Kotlin `BalanceViewModel.start`): the wallet balance now, the planned payments of a
 * period (× the months ahead) and the balance after them. The wallet balance and the planned payments amount are
 * shared legacy logic (`CalcWalletBalanceAct`, `PlannedPaymentsLogic`) called through `runLegacy`.
 */
import * as Effect from 'effect/Effect';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { appRuntime } from '@ivy/di/AppRuntime';
import { findFirst } from '@ivy/features/settings/data/settings';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import { toRange, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';

export interface BalanceData {
  readonly baseCurrencyCode: string;
  readonly currentBalance: number;
  readonly plannedPaymentsAmount: number;
  readonly balanceAfterPlannedPayments: number;
}

function ivyContext(): IvyWalletCtx {
  return appRuntime().runSync(
    Effect.gen(function* () {
      return yield* IvyWalletCtx.Tag;
    }),
  );
}

/** The app-wide selected period (what the screen opens with). */
export function selectedPeriod(): TimePeriod {
  return ivyContext().selectedPeriod;
}

/** The "start date of month" setting (month periods start on that day). */
export function startDayOfMonth(): number {
  return ivyContext().startDayOfMonth;
}

/**
 * The month period `increment` months away from `period` (null when `period` isn't a month); it also becomes the
 * app-wide selected period, like Kotlin.
 */
export function stepMonth(period: TimePeriod, increment: number): TimePeriod | null {
  const month = period.month;
  const year = period.year ?? dateNowUTC().year();
  return month != null ? incrementMonthPeriod(month, ivyContext(), increment, year) : null;
}

export async function loadBalance(period: TimePeriod, numberOfMonthsAhead: number): Promise<BalanceData> {
  const baseCurrencyCode = (await findFirst()).currency;
  const currentBalance = (
    await runLegacy(
      Effect.gen(function* () {
        const calcWalletBalanceAct = yield* CalcWalletBalanceAct.Tag;
        return yield* calcWalletBalanceAct.invoke(CalcWalletBalanceAct.Input({ baseCurrency: baseCurrencyCode }));
      }),
    )
  ).toDouble();

  // + positive if Income > Expenses else - negative
  const plannedPayments = await runLegacy(
    Effect.gen(function* () {
      const plannedPaymentsLogic = yield* PlannedPaymentsLogic.Tag;
      const ivyWalletCtx = yield* IvyWalletCtx.Tag;
      const timeConverter = yield* TimeConverter.Tag;
      const timeProvider = yield* TimeProvider.Tag;
      return yield* plannedPaymentsLogic.plannedPaymentsAmountFor(
        toRange(period, ivyWalletCtx.startDayOfMonth, timeConverter, timeProvider),
      );
    }),
  );
  const plannedPaymentsAmount = plannedPayments * (numberOfMonthsAhead >= 0 ? numberOfMonthsAhead : 1.0);

  return {
    baseCurrencyCode,
    currentBalance,
    plannedPaymentsAmount,
    balanceAfterPlannedPayments: currentBalance + plannedPaymentsAmount,
  };
}
