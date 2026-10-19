/**
 * NOTE(port): Kotlin infix composition -> plain functions (see PORTING.md "Legacy FRP").
 *
 *   a then b then c                 -> then(a, b, c)              (variadic, left-folding)
 *   x asParamTo act then f          -> then(asParamTo(x, act), f)
 *   f thenInvokeAfter act           -> yield* thenInvokeAfter(f, act)
 *   suspend { body }                -> () => Effect.gen(function* () { body })
 *
 * Every step may be an `Action` (run with `.invoke`), a function returning an `Effect`, or a plain function
 * returning a value (detected at runtime with `instanceof Action` / `Effect.isEffect`). A composed chain is a
 * function returning an `Effect`; it takes the arguments of its first step.
 */
import * as Effect from 'effect/Effect';
import { Unit } from '@ivy/kotlin/Kotlin';
import { Action } from './action/Action';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** Any composable step: an `Action`, a suspend function (returning an `Effect`) or a plain function. */
export type AnyStep = Action<Any, Any> | ((...args: Any[]) => unknown);

/** `Effect<A>` -> `A`, anything else stays as is. */
export type EffectValue<R> = R extends Effect.Effect<infer A, Any, Any> ? A : R;

/** The value a step produces: `Action<_, O>` -> `O`; `(…) => Effect<O>` -> `O`; `(…) => O` -> `O`. */
export type StepOut<S> = S extends Action<Any, infer O>
  ? O
  : S extends (...args: Any[]) => infer R
    ? EffectValue<R>
    : never;

/** The parameters a step takes: `Action<I, _>` -> `[I]`; a function -> its parameters. */
export type StepIn<S> = S extends Action<infer I, Any> ? [input: I] : S extends (...args: infer P) => unknown ? P : never;

/** A step that accepts `B`: `Action<B, _>`, `suspend (B) -> C` or `(B) -> C`. */
export type NextStep<B> = Action<B, Any> | ((b: B) => unknown);

/** A composed chain: the first step's parameters, the last step's value (as an `Effect`). */
export type Composed<S0, SN> = (...args: StepIn<S0>) => Effect.Effect<StepOut<SN>>;

/**
 * @internal Runs one step with the given arguments: `Action.invoke`, or call the function and lift a
 * non-Effect result with `Effect.succeed`.
 */
export function runStep(step: AnyStep, args: readonly unknown[]): Effect.Effect<Any> {
  return Effect.suspend(() => {
    if (step instanceof Action) return step.invoke(args[0]) as Effect.Effect<Any>;
    const result = (step as (...a: readonly unknown[]) => unknown)(...args);
    return Effect.isEffect(result) ? (result as Effect.Effect<Any>) : Effect.succeed(result);
  });
}

// Cases:
// A
// () -> B
// (A) -> B
// suspend () -> B
// suspend (A) -> B
// Action<A,B>

// Eligible 2nd position
// (A) -> B
// suspend (A) -> B
// Action<A,B>

// ~ 18 possible combinations
// Note: Non-suspend variants are skipped because or ambiguity errors

// -------------------------- A ------------------------------------
// A => (A) -> B
// inline infix fun <A, B> A.asParamTo(crossinline f: (A) -> B): () -> B = {
//    f(this)
// }

// A => suspend (A) -> B
// A => Action<A,B>
/** @deprecated Legacy code. Don't use it, please. */
export function asParamTo<A, S extends NextStep<A>>(self: A, f: S): () => Effect.Effect<StepOut<S>> {
  return () => runStep(f, [self]);
}
// -------------------------- A ------------------------------------

// -------------------------- () -> B ------------------------------------
// () -> B => suspend (B) -> C
// () -> B => Action<A,B>
// -------------------------- (A) -> C ------------------------------------
// (A) -> B => suspend (B) -> C
// -------------------------- suspend () -> B ------------------------------------
// suspend () -> B => suspend (B) -> C
// suspend () -> B => Action<A,B>
// -------------------------- suspend (A) -> B ------------------------------------
// suspend (A) -> B => suspend (B) -> C
// (A) -> B => Action<B,C>
// -------------------------- Action<A,B> ------------------------------------
// Action<A,B> => suspend (B) -> C
// Action<A,B> => Action<B,C>
// NOTE(port): all the `then` overloads above are one variadic, left-folding `then(a, b, c, …)`:
// `a then b then c` == `then(then(a, b), c)` == `then(a, b, c)`.
/** @deprecated Legacy code. Don't use it, please. */
export function then<S0 extends AnyStep, S1 extends NextStep<StepOut<S0>>>(s0: S0, s1: S1): Composed<S0, S1>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<S0 extends AnyStep, S1 extends NextStep<StepOut<S0>>, S2 extends NextStep<StepOut<S1>>>(
  s0: S0,
  s1: S1,
  s2: S2,
): Composed<S0, S2>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
>(s0: S0, s1: S1, s2: S2, s3: S3): Composed<S0, S3>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4): Composed<S0, S4>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
  S5 extends NextStep<StepOut<S4>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4, s5: S5): Composed<S0, S5>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
  S5 extends NextStep<StepOut<S4>>,
  S6 extends NextStep<StepOut<S5>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4, s5: S5, s6: S6): Composed<S0, S6>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
  S5 extends NextStep<StepOut<S4>>,
  S6 extends NextStep<StepOut<S5>>,
  S7 extends NextStep<StepOut<S6>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4, s5: S5, s6: S6, s7: S7): Composed<S0, S7>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
  S5 extends NextStep<StepOut<S4>>,
  S6 extends NextStep<StepOut<S5>>,
  S7 extends NextStep<StepOut<S6>>,
  S8 extends NextStep<StepOut<S7>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4, s5: S5, s6: S6, s7: S7, s8: S8): Composed<S0, S8>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<
  S0 extends AnyStep,
  S1 extends NextStep<StepOut<S0>>,
  S2 extends NextStep<StepOut<S1>>,
  S3 extends NextStep<StepOut<S2>>,
  S4 extends NextStep<StepOut<S3>>,
  S5 extends NextStep<StepOut<S4>>,
  S6 extends NextStep<StepOut<S5>>,
  S7 extends NextStep<StepOut<S6>>,
  S8 extends NextStep<StepOut<S7>>,
  S9 extends NextStep<StepOut<S8>>,
>(s0: S0, s1: S1, s2: S2, s3: S3, s4: S4, s5: S5, s6: S6, s7: S7, s8: S8, s9: S9): Composed<S0, S9>;
export function then(...steps: AnyStep[]): (...args: unknown[]) => Effect.Effect<unknown> {
  return (...args: unknown[]) =>
    Effect.gen(function* () {
      let value: unknown = yield* runStep(steps[0], args);
      for (let i = 1; i < steps.length; i++) {
        value = yield* runStep(steps[i], [value]);
      }
      return value;
    });
}

// ================================= thenInvokeAfter ==========================================
// First part:
// () -> B
// (A) -> B
// suspend () -> B
// suspend (A) -> B
// Action<A,B>

// Second part:
// (A) -> B
// suspend (A) -> B
// Action<A,B>

// --------------------------- () -> B -----------------------------
// () -> B => suspend (B) -> C
// () -> B => Action<B,C>
// --------------------------- (A) -> B -----------------------------
// INVALID BECAUSE "A" parameter will turn the function into lambda
// --------------------------- suspend () -> B -----------------------------
// () -> B => suspend (B) -> C
// suspend () -> B => Action<B,C>
// --------------------------- suspend (A) -> B -----------------------------
// INVALID BECAUSE NO "A"
// --------------------------- Action<Unit,B> -----------------------------
// Action<Unit,B> => suspend (B) -> C
// Action<A,B> => Action<B,C>
/** @deprecated Legacy code. Don't use it, please. */
export function thenInvokeAfter<S0 extends Action<void, Any> | (() => unknown), S1 extends NextStep<StepOut<S0>>>(
  self: S0,
  f: S1,
): Effect.Effect<StepOut<S1>> {
  return Effect.gen(function* () {
    const b: unknown = yield* runStep(self, self instanceof Action ? [Unit] : []);
    return yield* runStep(f, [b]);
  });
}
// ===============================  thenInvokeAfter =============================================

// ---------------------------------- .fixUnit() -------------------------------------------
// NOTE(port): the four `fixUnit()` overloads ((() -> C) <-> ((Unit) -> C), suspend or not) are one function:
// the result can be called both with and without `Unit`.
/** @deprecated Legacy code. Don't use it, please. */
export function fixUnit<C>(self: (unit: void) => C): (unit?: void) => C {
  return () => self(Unit);
}
// ---------------------------------- .fixUnit() -------------------------------------------

/** @deprecated Legacy code. Don't use it, please. */
export function lambda<A, B>(self: Action<A, B>): (a: A) => Effect.Effect<B>;
/** @deprecated Legacy code. Don't use it, please. */
export function lambda<A>(self: A): () => Effect.Effect<A>;
export function lambda(self: unknown): (a?: unknown) => Effect.Effect<unknown> {
  if (self instanceof Action) {
    return (a?: unknown) => self.invoke(a);
  }
  return () => Effect.sync(() => self);
}
