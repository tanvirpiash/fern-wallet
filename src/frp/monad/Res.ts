import * as Effect from 'effect/Effect';
import { tryCatch } from '@ivy/kotlin/coroutines';
import {
  asParamTo,
  runStep,
  thenInvokeAfter,
  type AnyStep,
  type NextStep,
  type StepIn,
  type StepOut,
} from '../Composition';

/** @deprecated Legacy code. Use Arrow's Either */
export type Res<E, T> = Res.Ok<T> | Res.Err<E>;

export namespace Res {
  export interface Ok<T> {
    readonly _tag: 'Ok';
    readonly data: T;
  }

  export function Ok<T>(p: Omit<Ok<T>, '_tag'>): Ok<T> {
    return { _tag: 'Ok', ...p };
  }

  export interface Err<E> {
    readonly _tag: 'Err';
    readonly error: E;
  }

  export function Err<E>(p: Omit<Err<E>, '_tag'>): Err<E> {
    return { _tag: 'Err', ...p };
  }
}

/** The error type `E` of a `Res<E, T>`. */
export type ResError<R> = R extends Res.Err<infer E> ? E : never;

/** The success type `T` of a `Res<E, T>`. */
export type ResData<R> = R extends Res.Ok<infer T> ? T : never;

/** NOTE(port): Kotlin `catch (e: Exception)` hands over an `Exception`; non-`Error` throwables are wrapped. */
function asException(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

/** @deprecated Legacy code. Don't use it, please. */
export function map<E, T, S>(self: Res<E, T>, f: (res: Res<E, T>) => S): S {
  return f(self);
}

/** @deprecated Legacy code. Don't use it, please. */
export function tryOp<T>(operation: () => Effect.Effect<T>): () => Effect.Effect<Res<Error, T>> {
  return () =>
    tryCatch(
      thenInvokeAfter(operation, (it: T): Res<Error, T> => Res.Ok({ data: it })),
      (e): Res<Error, T> => Res.Err({ error: asException(e) }),
    );
}

/** @deprecated Legacy code. Don't use it, please. */
export function tryOpWithParam<A, T>(operation: (a: A) => Effect.Effect<T>): (a: A) => Effect.Effect<Res<Error, T>> {
  return (a: A) =>
    tryCatch(
      thenInvokeAfter(asParamTo(a, operation), (it: T): Res<Error, T> => Res.Ok({ data: it })),
      (e): Res<Error, T> => Res.Err({ error: asException(e) }),
    );
}

// ------------------ mapError --------------------------------------
// NOTE(port): both `mapError` overloads (receiver `suspend (A) -> Res` or `suspend () -> Res`) are one function.
/** @deprecated Legacy code. Don't use it, please. */
export function mapError<S0 extends AnyStep, S1 extends NextStep<ResError<StepOut<S0>>>>(
  self: S0,
  errorMapping: S1,
): (...args: StepIn<S0>) => Effect.Effect<Res<StepOut<S1>, ResData<StepOut<S0>>>> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const res: Res<ResError<StepOut<S0>>, ResData<StepOut<S0>>> = yield* runStep(self, args);
      switch (res._tag) {
        case 'Err':
          return Res.Err({ error: (yield* runStep(errorMapping, [res.error])) as StepOut<S1> });
        case 'Ok':
          return res;
      }
    });
}
// ------------------ mapError --------------------------------------

// ------------------ mapSuccess --------------------------------------
// NOTE(port): the three `mapSuccess` overloads (receiver `suspend (A) -> Res` or `suspend () -> Res`; mapping
// `suspend (T) -> T2` or `Action<T, T2>`) are one function.
/** @deprecated Legacy code. Don't use it, please. */
export function mapSuccess<S0 extends AnyStep, S1 extends NextStep<ResData<StepOut<S0>>>>(
  self: S0,
  successMapping: S1,
): (...args: StepIn<S0>) => Effect.Effect<Res<ResError<StepOut<S0>>, StepOut<S1>>> {
  return (...args: StepIn<S0>) =>
    Effect.gen(function* () {
      const res: Res<ResError<StepOut<S0>>, ResData<StepOut<S0>>> = yield* runStep(self, args);
      switch (res._tag) {
        case 'Err':
          return res;
        case 'Ok':
          return Res.Ok({ data: (yield* runStep(successMapping, [res.data])) as StepOut<S1> });
      }
    });
}
// ------------------ mapSuccess --------------------------------------
