import { expect } from 'vitest';
import { shouldBeApprox as doubleShouldBeApprox } from '@ivy/data/model/testing/DoubleApproxAssertion';
import { nn } from '@ivy/kotlin/Kotlin';
import type { StatSummary } from './StatSummary';

/**
 * `infix fun StatSummary.shouldBeApprox(other: StatSummary)`.
 *
 * NOTE(port): the `Double.shouldBeApprox` overload it calls is imported as `doubleShouldBeApprox` (no overloading).
 */
export function shouldBeApprox(self: StatSummary, other: StatSummary): void {
  expect(self.trnCount).toBe(other.trnCount);
  expect(new Set(self.values.keys())).toEqual(new Set(other.values.keys()));
  for (const key of self.values.keys()) {
    doubleShouldBeApprox(nn(self.values.get(key)).value, nn(other.values.get(key)).value);
  }
}
