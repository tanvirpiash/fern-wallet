/**
 * App-wide session state (was the Kotlin app-wide context object): the selected period (shared by Home, Transactions, Pie
 * chart, Balance…), the "start day of month" setting in memory, the running theme (the saved one is in the settings
 * table; `FernRoot` follows this) and the "data backup completed" flag.
 *
 *   const period = useAppContext((s) => s.selectedPeriod)    // in components (re-renders on change)
 *   useAppContext.getState().startDayOfMonth                  // anywhere else
 *   setSelectedPeriod(period)
 */
import { create } from 'zustand';
import { Theme } from '@fern/features/settings/data/settings';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { setPinnedZoneId, today } from '@fern/core/time/clock';
import { currentMonthPeriod, incrementMonthPeriod, type TimePeriod } from '@fern/core/time/period';

export interface AppContext {
  /** the period the period-based screens open with */
  readonly selectedPeriod: TimePeriod;
  /** false until a screen initialized the selected period for this session (`initSelectedPeriod`) */
  readonly selectedPeriodInitialized: boolean;
  /** 1..31: month periods start on this day */
  readonly startDayOfMonth: number;
  /** the running theme (set at start from the settings row, else the system's) */
  readonly theme: Theme;
  readonly dataBackupCompleted: boolean;
}

function initialState(): AppContext {
  return {
    selectedPeriod: currentMonthPeriod(1),
    selectedPeriodInitialized: false,
    startDayOfMonth: 1,
    theme: Theme.LIGHT,
    dataBackupCompleted: false,
  };
}

export const useAppContext = create<AppContext>(() => initialState());

/** Tests: back to the start state. */
export function resetAppContext(): void {
  useAppContext.setState(initialState(), true);
}

/**
 * "Delete all data": the session starts over like a new install — the selected period goes back to the current month
 * on the next Home start, the start day to 1, "backup done" off — without restarting the app (Kotlin kept them until
 * the process died). The running theme stays until the new settings row is read.
 */
export function resetSession(): void {
  const { theme } = useAppContext.getState();
  useAppContext.setState({ ...initialState(), theme }, true);
}

export function setSelectedPeriod(period: TimePeriod): void {
  useAppContext.setState({ selectedPeriod: period });
}

/**
 * The current month (for `startDayOfMonth`) the first time in the session — or always with `forceReinitialize` —
 * otherwise the selected period as it is.
 */
export function initSelectedPeriod(startDayOfMonth: number, forceReinitialize = false): TimePeriod {
  const state = useAppContext.getState();
  if (!state.selectedPeriodInitialized || forceReinitialize) {
    const period = currentMonthPeriod(startDayOfMonth);
    useAppContext.setState({ selectedPeriod: period, selectedPeriodInitialized: true });
    return period;
  }
  return state.selectedPeriod;
}

/**
 * The month arrows (Kotlin `incrementMonthPeriod`): the month period `increment` months away from `period` (its year,
 * else the current year), which also becomes the selected period — or null when `period` isn't a month.
 */
export function stepSelectedMonth(period: TimePeriod, increment: number): TimePeriod | null {
  const month = period.month;
  if (month == null) return null;
  const next = incrementMonthPeriod(month, increment, period.year ?? today().year());
  setSelectedPeriod(next);
  return next;
}

export function setStartDayOfMonth(day: number): void {
  useAppContext.setState({ startDayOfMonth: day });
}

/** Puts the stored start day of month (default 1) in memory and returns it. */
export function initStartDayOfMonth(): number {
  const day = prefs.getInt(PrefKey.startDateOfMonth, 1);
  setStartDayOfMonth(day);
  return day;
}

/**
 * Kotlin `UpdateStartDayOfMonthAct`: a day in 1..31 is stored, put in memory and restarts the selected period at the
 * current month. Returns false (nothing changes) for other days.
 */
export function updateStartDayOfMonth(startDay: number): boolean {
  if (!(startDay >= 1 && startDay <= 31)) return false;
  prefs.setInt(PrefKey.startDateOfMonth, startDay);
  setStartDayOfMonth(startDay);
  initSelectedPeriod(startDay, true);
  return true;
}

function samePeriod(a: TimePeriod, b: TimePeriod): boolean {
  return (
    a.month?.monthValue === b.month?.monthValue && a.year === b.year && a.fromToRange == null && a.lastNRange == null
  );
}

/**
 * The "Time zone" setting (IANA id, null = follow the device; `@fern/core/time/clock`). "Today" may move to another
 * day or month, so a selected period that was the current month becomes the current month of the new zone (an
 * older / custom period is kept). The queries refetch (`@fern/core/query`) and the reminders are rescheduled
 * (`followTransactionReminders`) on the setting change itself.
 */
export function updateTimeZone(id: string | null): void {
  const { selectedPeriod, selectedPeriodInitialized, startDayOfMonth } = useAppContext.getState();
  const wasCurrent = samePeriod(selectedPeriod, currentMonthPeriod(startDayOfMonth));
  setPinnedZoneId(id);
  if (wasCurrent || !selectedPeriodInitialized) {
    useAppContext.setState({ selectedPeriod: currentMonthPeriod(startDayOfMonth) });
  }
}

/**
 * "Today" moved without a setting change (a new day while the app stayed in memory, or another device zone): a selected
 * period that was the current month (`previousCurrent`) becomes the new current month; an older / custom one is kept.
 */
export function followToday(previousCurrent: TimePeriod): void {
  const { selectedPeriod, startDayOfMonth } = useAppContext.getState();
  if (samePeriod(selectedPeriod, previousCurrent)) {
    useAppContext.setState({ selectedPeriod: currentMonthPeriod(startDayOfMonth) });
  }
}

export function setTheme(theme: Theme): void {
  useAppContext.setState({ theme });
}

export function setDataBackupCompleted(completed: boolean): void {
  useAppContext.setState({ dataBackupCompleted: completed });
}
