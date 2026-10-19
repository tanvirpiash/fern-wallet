import * as Effect from 'effect/Effect';
import { runStep, type AnyStep, type NextStep, type StepIn, type StepOut } from '../Composition';

/** The element type `B` of a step producing `List<B>`. */
export type StepListItem<S> = StepOut<S> extends readonly (infer B)[] ? B : never;

/** The element type `C` of a step producing `List<C>`. */
type StepOutItem<S> = StepOut<S> extends readonly (infer C)[] ? C : never;

// NOTE(port): the `thenMap` overloads (receiver `suspend (A) -> List<B>`, `suspend () -> List<B>` or
// `Action<A, List<B>>`; transform `suspend (B) -> C` or `Action<B, C>`) are one function:
// `a thenMap f` -> `thenMap(a, f)`. The transform runs sequentially, like `list.map { }`.
/** @deprecated Legacy code. Don't use it, please. */
export function thenMap<S0 extends AnyStep, S1 extends NextStep<StepListItem<S0>>>(
  self: S0,
  transform: S1,
): (...args: StepIn<S0>) => Effect.Effect<StepOut<S1>[]> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const list: readonly unknown[] = yield* runStep(self, args);
      const out: StepOut<S1>[] = [];
      for (const it of list) {
        out.push(yield* runStep(transform, [it]));
      }
      return out;
    });
}

export function thenFlatMap<S0 extends AnyStep, S1 extends NextStep<StepListItem<S0>>>(
  self: S0,
  transform: S1,
): (...args: StepIn<S0>) => Effect.Effect<StepOutItem<S1>[]> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const list: readonly unknown[] = yield* runStep(self, args);
      const out: StepOutItem<S1>[] = [];
      for (const it of list) {
        const items: readonly StepOutItem<S1>[] = yield* runStep(transform, [it]);
        out.push(...items);
      }
      return out;
    });
}
