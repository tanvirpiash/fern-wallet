/**
 * Back in the foreground, "today" may be another day (the app stayed in memory overnight) or, without a "Time zone"
 * setting, the device may be in another zone (travel). Queries compute "today" when they run and never go stale on
 * their own (`./query`), so they all refetch, and a selected period that was the current month moves to the new one
 * (like a change of the setting, `updateTimeZone`). On the same day, only the queries that depend on the time of day
 * (`meta.now`: balances up to now, due lists) refetch. The reminders reschedule on their own when the app is active.
 */
import { AppState } from 'react-native';
import { followToday, useAppContext } from '@fern/core/appContext';
import { queryClient } from '@fern/core/query';
import { pinnedZone, refreshDeviceZone, today } from '@fern/core/time/clock';
import { currentMonthPeriod } from '@fern/core/time/period';

let following = false;

/** Starts following day and device-zone changes (once). */
export function followClockChanges(): void {
  if (following) return;
  following = true;
  let lastDay = today();
  let lastCurrent = currentMonthPeriod(useAppContext.getState().startDayOfMonth);
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    const zoneMoved = refreshDeviceZone() && pinnedZone() == null;
    const day = today();
    if (!zoneMoved && day.equals(lastDay)) {
      void queryClient.invalidateQueries({ predicate: (q) => q.meta?.now === true });
      return;
    }
    followToday(lastCurrent);
    lastDay = day;
    lastCurrent = currentMonthPeriod(useAppContext.getState().startDayOfMonth);
    void queryClient.invalidateQueries();
  });
}
