import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Result from 'effect/Result';
import { error } from '@ivy/kotlin/Kotlin';
import type { PositiveValue } from '@ivy/data/model/Value';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';

/** `fun <T> List<T>.toNonEmptyList(): NonEmptyList<T>` */
export function toNonEmptyList<T>(self: readonly T[]): NonEmptyReadonlyArray<T> {
  // Arrow `toNonEmptyListOrNull()`
  const nel = self.length === 0 ? null : (self as unknown as NonEmptyReadonlyArray<T>);
  return nel ?? error(`Test setup error! Expected [${self.join(', ')}] to be non-empty.`);
}

/** `fun NonEmptyList<PositiveValue>.sum(): PositiveDouble` */
export function sum(self: NonEmptyReadonlyArray<PositiveValue>): PositiveDouble {
  let sum = 0.0;
  for (const value of self) {
    const result = PositiveDouble.from(sum + value.amount.value);
    if (Result.isSuccess(result)) {
      const newSum = result.success;
      sum = newSum.value;
    }
    if (Result.isFailure(result)) {
      sum = Number.MAX_VALUE;
    }
  }
  return PositiveDouble.unsafe(sum);
}
