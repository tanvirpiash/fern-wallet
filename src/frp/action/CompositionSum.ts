import * as Effect from 'effect/Effect';
import { BigDecimal } from '@ivy/java/math';
import { runStep, type AnyStep, type StepIn } from '../Composition';
import type { StepListItem } from './CompositionMap';

// NOTE(port): both `thenSum` overloads (receiver `suspend (A) -> List<B>` or `Action<A, List<B>>`) are one
// function: `a thenSum { it.amount }` -> `thenSum(a, (it) => it.amount)`.
/** @deprecated Legacy code. Don't use it, please. */
export function thenSum<S0 extends AnyStep>(
  self: S0,
  value: (b: StepListItem<S0>) => BigDecimal,
): (...args: StepIn<S0>) => Effect.Effect<BigDecimal> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const list: readonly StepListItem<S0>[] = yield* runStep(self, args);
      return list.reduce<BigDecimal>((acc, b) => acc.plus(value(b)), BigDecimal.ZERO);
    });
}
