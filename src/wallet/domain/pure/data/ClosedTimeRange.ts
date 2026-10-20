import type { Instant } from '@ivy/java/time';
import { ivyMinTime } from '@ivy/legacy/utils/DateExt';
import { nowInstant } from '@ivy/core/time/clock';

export interface ClosedTimeRange {
  readonly from: Instant;
  readonly to: Instant;
}

export function ClosedTimeRange(p: ClosedTimeRange): ClosedTimeRange {
  return p;
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ClosedTimeRange {
  export function allTimeIvy(): ClosedTimeRange {
    return ClosedTimeRange({
      from: ivyMinTime(),
      to: nowInstant(),
    });
  }

  export function to(to: Instant): ClosedTimeRange {
    return ClosedTimeRange({
      from: ivyMinTime(),
      to: to,
    });
  }
}
