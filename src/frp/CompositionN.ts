import * as Effect from 'effect/Effect';
import { Action } from './action/Action';

// TODO: Implement properly

// NOTE(port): the four Kotlin overloads are one `then` with runtime dispatch:
// - `((A, B) -> C).then((C) -> D): (A, B) -> D` and `((A, B, C) -> D).then((D) -> E)` stay non-suspend;
// - `((A, B) -> C).then(Action<C, D>)` and `(suspend (A, B) -> C).then(suspend (C) -> D)` return an `Effect`.
// Imported from here (`import { then } from '@ivy/frp/CompositionN'`) only for multi-argument receivers;
// `@ivy/frp/Composition`'s variadic `then` also accepts multi-argument first steps.
/** @deprecated Legacy code. Don't use it, please. */
export function then<P extends unknown[], C, D>(
  self: (...args: P) => C,
  act: Action<C, D>,
): (...args: P) => Effect.Effect<D>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<P extends unknown[], C, D>(
  self: (...args: P) => Effect.Effect<C>,
  f: (c: C) => Effect.Effect<D>,
): (...args: P) => Effect.Effect<D>;
/** @deprecated Legacy code. Don't use it, please. */
export function then<P extends unknown[], C, D>(self: (...args: P) => C, f: (c: C) => D): (...args: P) => D;
export function then(
  self: (...args: unknown[]) => unknown,
  f: Action<unknown, unknown> | ((c: unknown) => unknown),
): (...args: unknown[]) => unknown {
  return (...args: unknown[]) => {
    if (f instanceof Action) {
      return Effect.suspend(() => f.invoke(self(...args)));
    }
    const c = self(...args);
    if (Effect.isEffect(c)) {
      return Effect.flatMap(c as Effect.Effect<unknown>, (cv) => {
        const d = f(cv);
        return Effect.isEffect(d) ? (d as Effect.Effect<unknown>) : Effect.succeed(d);
      });
    }
    return f(c);
  };
}
