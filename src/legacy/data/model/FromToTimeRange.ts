import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { Transaction as DataTransaction } from '@ivy/data/model/Transaction';
import { ZoneOffset, type Instant } from '@ivy/java/time';
import { nn } from '@ivy/kotlin/Kotlin';
import { dateNowUTC, ivyMaxTime, ivyMinTime } from '@ivy/legacy/utils/DateExt';
import { nowInstant, nowLocal, toUTC } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { ClosedTimeRange } from '@ivy/wallet/domain/pure/data/ClosedTimeRange';

/** The type and its texts live in `@ivy/core/time/period`; the legacy domain's range helpers stay here. */
export { FromToTimeRange } from '@ivy/core/time/period';

/** Kotlin member `fun from(): Instant` */
export function from(self: FromToTimeRange): Instant {
  return self.from ?? ivyMinTime();
}

/** Kotlin member `fun to(): Instant` */
export function to(self: FromToTimeRange): Instant {
  return self.to ?? ivyMaxTime();
}

export function upcomingFrom(self: FromToTimeRange): Instant {
  const startOfDayNowUTC = nowInstant();
  return includes(self, startOfDayNowUTC) ? startOfDayNowUTC : from(self);
}

export function overdueTo(self: FromToTimeRange): Instant {
  const startOfDayNowUTC = nowInstant();
  return includes(self, startOfDayNowUTC) ? startOfDayNowUTC : to(self);
}

export function includes(self: FromToTimeRange, dateTime: Instant): boolean {
  return dateTime.isAfter(from(self)) && dateTime.isBefore(to(self));
}

/** @deprecated Uses legacy Transaction */
export function filterUpcomingLegacy(self: Iterable<Transaction>): Transaction[] {
  const todayStartOfDayUtc_ = todayStartOfDayUtc();
  return Array.from(self).filter(
    // make sure that it's in the future
    (it) => it.dueDate != null && nn(it.dueDate).isAfter(todayStartOfDayUtc_),
  );
}

export function filterUpcoming(self: Iterable<DataTransaction>): DataTransaction[] {
  const todayStartOfDayUTC = dateNowUTC().atStartOfDay().toInstant(ZoneOffset.UTC);

  return Array.from(self).filter(
    // make sure that it's in the future
    (it) => !it.settled && it.time.isAfter(todayStartOfDayUTC),
  );
}

/** @deprecated Uses legacy Transaction */
export function filterOverdueLegacy(self: Iterable<Transaction>): Transaction[] {
  const todayStartOfDayUTC = todayStartOfDayUtc();
  return Array.from(self).filter(
    // make sure that it's in the past
    (it) => it.dueDate != null && nn(it.dueDate).isBefore(todayStartOfDayUTC),
  );
}

export function todayStartOfDayUtc(): Instant {
  return toUTC(nowLocal().withHour(0).withMinute(0).withSecond(0));
}

export function filterOverdue(self: Iterable<DataTransaction>): DataTransaction[] {
  const todayStartOfDayUTC = dateNowUTC().atStartOfDay().toInstant(ZoneOffset.UTC);

  return Array.from(self).filter(
    // make sure that it's in the past
    (it) => !it.settled && it.time.isBefore(todayStartOfDayUTC),
  );
}

export function toCloseTimeRangeUnsafe(self: FromToTimeRange): ClosedTimeRange {
  return ClosedTimeRange({
    from: from(self),
    to: to(self),
  });
}

export function toCloseTimeRange(self: FromToTimeRange): ClosedTimeRange {
  return ClosedTimeRange({
    from: self.from ?? ivyMinTime(),
    to: self.to ?? ivyMaxTime(),
  });
}

export function toUTCCloseTimeRange(self: FromToTimeRange): ClosedTimeRange {
  return ClosedTimeRange({
    from: self.from ?? ivyMinTime(),
    to: self.to ?? ivyMaxTime(),
  });
}
