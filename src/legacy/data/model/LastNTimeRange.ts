import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { Instant } from '@ivy/java/time';
import { forDisplay as intervalForDisplay, incrementDate } from '@ivy/legacy/IntervalTypeExt';

/** @Immutable */
export interface LastNTimeRange {
  readonly periodN: number;
  readonly periodType: IntervalType;
}

export function LastNTimeRange(p: LastNTimeRange): LastNTimeRange {
  return p;
}

export function fromDate(self: LastNTimeRange, timeProvider: TimeProvider): Instant {
  return incrementDate(self.periodType, timeProvider.utcNow(), -self.periodN);
}

export function forDisplay(self: LastNTimeRange): string {
  return `${self.periodN} ${intervalForDisplay(self.periodType, self.periodN)}`;
}
