import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Transaction as DataTransaction } from '@ivy/data/model/Transaction';
import { ZoneOffset, type Instant } from '@ivy/java/time';
import { nn } from '@ivy/kotlin/Kotlin';
import { dateNowUTC, ivyMaxTime, ivyMinTime } from '@ivy/legacy/utils/DateExt';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { ClosedTimeRange } from '@ivy/wallet/domain/pure/data/ClosedTimeRange';

/** @Immutable */
export interface FromToTimeRange {
  readonly from: Instant | null;
  readonly to: Instant | null;
}

export function FromToTimeRange(p: FromToTimeRange): FromToTimeRange {
  return p;
}

/** Kotlin member `fun from(): Instant` */
export function from(self: FromToTimeRange): Instant {
  return self.from ?? ivyMinTime();
}

/** Kotlin member `fun to(): Instant` */
export function to(self: FromToTimeRange): Instant {
  return self.to ?? ivyMaxTime();
}

export function upcomingFrom(self: FromToTimeRange, timeProvider: TimeProvider): Instant {
  const startOfDayNowUTC = timeProvider.utcNow();
  return includes(self, startOfDayNowUTC) ? startOfDayNowUTC : from(self);
}

export function overdueTo(self: FromToTimeRange, timeProvider: TimeProvider): Instant {
  const startOfDayNowUTC = timeProvider.utcNow();
  return includes(self, startOfDayNowUTC) ? startOfDayNowUTC : to(self);
}

export function includes(self: FromToTimeRange, dateTime: Instant): boolean {
  return dateTime.isAfter(from(self)) && dateTime.isBefore(to(self));
}

export function toDisplay(self: FromToTimeRange, timeFormatter: TimeFormatter): string {
  const style = TimeFormatter.Style.DateOnly({ includeWeekDay: false });
  const from = self.from;
  const to = self.to;
  if (from != null && to != null) {
    return `${timeFormatter.formatLocal(from, style)} - ${timeFormatter.formatLocal(to, style)}`;
  } else if (from != null && to == null) {
    return `From ${timeFormatter.formatLocal(from, style)}`;
  } else if (from == null && to != null) {
    return `To ${timeFormatter.formatLocal(to, style)}`;
  } else {
    return 'Range';
  }
}

/** @deprecated Uses legacy Transaction */
export function filterUpcomingLegacy(
  self: Iterable<Transaction>,
  timeProvider: TimeProvider,
  timeConverter: TimeConverter,
): Transaction[] {
  const todayStartOfDayUtc_ = todayStartOfDayUtc(timeProvider, timeConverter);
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
export function filterOverdueLegacy(
  self: Iterable<Transaction>,
  timeProvider: TimeProvider,
  timeConverter: TimeConverter,
): Transaction[] {
  const todayStartOfDayUTC = todayStartOfDayUtc(timeProvider, timeConverter);
  return Array.from(self).filter(
    // make sure that it's in the past
    (it) => it.dueDate != null && nn(it.dueDate).isBefore(todayStartOfDayUTC),
  );
}

export function todayStartOfDayUtc(timeProvider: TimeProvider, timeConverter: TimeConverter): Instant {
  return timeConverter.toUTC(timeProvider.localNow().withHour(0).withMinute(0).withSecond(0));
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
