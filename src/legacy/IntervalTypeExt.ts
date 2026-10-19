import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { ChronoUnit, ZoneOffset, type Instant } from '@ivy/java/time';
import { R } from '@ivy/R';

export function forDisplay(self: IntervalType, intervalN: number): string {
  const plural = intervalN > 1 || intervalN === 0;
  switch (self) {
    case IntervalType.DAY:
      return plural ? stringRes(R.string.days) : stringRes(R.string.day);
    case IntervalType.WEEK:
      return plural ? stringRes(R.string.weeks) : stringRes(R.string.week);
    case IntervalType.MONTH:
      return plural ? stringRes(R.string.months) : stringRes(R.string.month);
    case IntervalType.YEAR:
      return plural ? stringRes(R.string.years) : stringRes(R.string.year);
  }
}

export function incrementDate(self: IntervalType, date: Instant, intervalN: number): Instant {
  switch (self) {
    case IntervalType.DAY:
      return date.plus(intervalN, ChronoUnit.DAYS);
    case IntervalType.WEEK:
      return date.plus(intervalN * 7, ChronoUnit.DAYS);
    case IntervalType.MONTH:
      return date.atZone(ZoneOffset.UTC).plusMonths(intervalN).toInstant();
    case IntervalType.YEAR:
      return date.atZone(ZoneOffset.UTC).plusYears(intervalN).toInstant();
  }
}
