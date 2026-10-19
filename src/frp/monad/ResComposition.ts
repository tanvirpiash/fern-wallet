import * as Effect from 'effect/Effect';
import { runStep, type AnyStep, type NextStep, type StepIn, type StepOut } from '../Composition';
import type { Res, ResData, ResError } from './Res';

// Action -> Action
// Action -> Suspend fun
// Suspend fun -> Action
// Suspend fun -> Suspend fund
// Suspend fun () -> Suspend fun ()
// NOTE(port): the six `thenIfSuccess` overloads (receiver `Action<A, Res>`, `suspend (A) -> Res` or
// `suspend () -> Res`; continuation `Action<T1, Res>` or `suspend (T1) -> Res`) are one function:
// `a thenIfSuccess b` -> `thenIfSuccess(a, b)`.
/** @deprecated Legacy code. Don't use it, please. */
export function thenIfSuccess<S0 extends AnyStep, S1 extends NextStep<ResData<StepOut<S0>>>>(
  self: S0,
  act: S1,
): (...args: StepIn<S0>) => Effect.Effect<StepOut<S1> | Res.Err<ResError<StepOut<S0>>>> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const res1: Res<ResError<StepOut<S0>>, ResData<StepOut<S0>>> = yield* runStep(self, args);
      switch (res1._tag) {
        case 'Err':
          return res1;
        case 'Ok':
          return (yield* runStep(act, [res1.data])) as StepOut<S1>;
      }
    });
}
