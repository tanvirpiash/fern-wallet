/**
 * The savings goal ("buffer") battery (Kotlin `BufferBattery`): the fill is `buffer / balance`, "left to spend" is
 * `balance − buffer`, exceeded when the balance is below the goal.
 *
 * Departs from Kotlin where it was wrong: a zero / negative balance below the goal is a full battery (Kotlin's
 * `buffer / balance` went negative → an empty bar next to "exceeded"), and "exceeded" needs at least a displayed cent
 * (no "exceeded by 0.00" from floating-point residue).
 */
import { exactSum } from '@fern/core/money/decimal';
import { displaysAsZero } from '@fern/core/money/format';

export function savingsGoalProgress(
  balance: number,
  buffer: number,
  currency: string,
): { readonly usedPercent: number; readonly exceeded: boolean; readonly leftToSpend: number } {
  const leftToSpend = exactSum([balance, -buffer]);
  const exceeded = leftToSpend < 0 && !displaysAsZero(leftToSpend, currency);
  const usedPercent = exceeded ? 1 : balance > 0 ? Math.min(1, Math.max(0, buffer / balance)) : 0;
  return { usedPercent, exceeded, leftToSpend };
}
