import type { Instant } from '@ivy/java/time';

/** sealed interface TimeRange */
export type TimeRange = TimeRange.AllTime | TimeRange.Before | TimeRange.After;

export namespace TimeRange {
  export interface AllTime {
    readonly _tag: 'AllTime';
  }

  export const AllTime: AllTime = { _tag: 'AllTime' };

  /**
   * @param time before this point in time (inclusive)
   */
  export interface Before {
    readonly _tag: 'Before';
    readonly time: Instant;
  }

  export function Before(p: Omit<Before, '_tag'>): Before {
    return { _tag: 'Before', ...p };
  }

  /**
   * @param time after this point in time (inclusive)
   */
  export interface After {
    readonly _tag: 'After';
    readonly time: Instant;
  }

  export function After(p: Omit<After, '_tag'>): After {
    return { _tag: 'After', ...p };
  }
}
