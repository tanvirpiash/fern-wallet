import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { BigDecimal } from '@ivy/java/math';
import { requireNotNull } from '@ivy/kotlin/Kotlin';

/** Arrow `NonEmptyList.fromListUnsafe(list)` (throws on an empty list, like `list[0]`). */
function fromListUnsafe<T>(list: readonly T[]): NonEmptyReadonlyArray<T> {
  if (list.length === 0)
    throw new RangeError("IndexOutOfBoundsException: Empty list doesn't contain element at index 0.");
  return list as unknown as NonEmptyReadonlyArray<T>;
}

/** Arrow `List.toNonEmptyListOrNull()` */
function toNonEmptyListOrNull<T>(list: readonly T[]): NonEmptyReadonlyArray<T> | null {
  return list.length === 0 ? null : (list as unknown as NonEmptyReadonlyArray<T>);
}

export function mapIndexedNel<T>(
  self: NonEmptyReadonlyArray<T>,
  f: (index: number, it: T) => T,
): NonEmptyReadonlyArray<T> {
  return fromListUnsafe(self.map((it, index) => f(index, it)));
}

export function mapIndexedNelSuspend<T>(
  self: NonEmptyReadonlyArray<T>,
  f: (index: number, it: T) => Effect.Effect<T>,
): Effect.Effect<NonEmptyReadonlyArray<T>> {
  return Effect.gen(function* () {
    const result: T[] = [];
    for (const [index, elem] of self.entries()) {
      result.push(yield* f(index, elem));
    }
    return requireNotNull(toNonEmptyListOrNull(result));
  });
}

export function nonEmptyListOfZeros(n: number): NonEmptyReadonlyArray<BigDecimal> {
  return fromListUnsafe(Array.from({ length: n }, () => BigDecimal.ZERO));
}

/** Kotlin `fun Option<BigDecimal>.orZero(): BigDecimal` */
export function orZero(self: Option.Option<BigDecimal>): BigDecimal {
  return Option.getOrNull(self) ?? BigDecimal.ZERO;
}
