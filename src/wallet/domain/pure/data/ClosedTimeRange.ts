import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Instant } from '@ivy/java/time';
import { ivyMinTime } from '@ivy/legacy/utils/DateExt';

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
  export function allTimeIvy(timeProvider: TimeProvider): ClosedTimeRange {
    return ClosedTimeRange({
      from: ivyMinTime(),
      to: timeProvider.utcNow(),
    });
  }

  export function to(to: Instant): ClosedTimeRange {
    return ClosedTimeRange({
      from: ivyMinTime(),
      to: to,
    });
  }
}
