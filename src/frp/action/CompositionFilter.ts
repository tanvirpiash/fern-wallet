import * as Effect from 'effect/Effect';
import { runStep, type AnyStep, type StepIn } from '../Composition';
import type { StepListItem } from './CompositionMap';

// NOTE(port): the three `thenFilter` overloads (receiver `suspend (A) -> List<B>`, `Action<A, List<B>>` or
// `suspend () -> List<B>`; predicate `(B) -> Boolean` or `suspend (B) -> Boolean`) are one function:
// `a thenFilter p` -> `thenFilter(a, p)`.
/** @deprecated Legacy code. Don't use it, please. */
export function thenFilter<S0 extends AnyStep>(
  self: S0,
  predicate: (b: StepListItem<S0>) => boolean | Effect.Effect<boolean>,
): (...args: StepIn<S0>) => Effect.Effect<StepListItem<S0>[]> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const list: readonly StepListItem<S0>[] = yield* runStep(self, args);
      const out: StepListItem<S0>[] = [];
      for (const it of list) {
        const keep: boolean = yield* runStep(predicate, [it]);
        if (keep) out.push(it);
      }
      return out;
    });
}
