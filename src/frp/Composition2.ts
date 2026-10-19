import * as Option from 'effect/Option';

/**
 * Non suspend function composition. !EXPERIMENTAL!
 */

// Cases:
// A
// () -> B
// (A) -> B

// Eligible 2nd position
// (A) -> B

// --------- A (asParamTo2) -------------------------
/** @deprecated Legacy code. Don't use it, please. */
export function asParamTo2<A, B>(self: A, f: (a: A) => B): () => B {
  return () => f(self);
}
// --------- A (asParamTo2) -------------------------

// () -> B => (B) -> C
// (A) -> B => (B) -> C
// NOTE(port): both `then2` overloads are one function; the result takes the first function's arguments.
/** @deprecated Legacy code. Don't use it, please. */
export function then2<P extends unknown[], B, C>(self: (...args: P) => B, f: (b: B) => C): (...args: P) => C {
  return (...args: P) => {
    const b = self(...args);
    return f(b);
  };
}

/** @deprecated Legacy code. Don't use it, please. */
export function thenMaybe2<A, B, C>(self: (a: A) => Option.Option<B>, f: (b: B) => C): (a: A) => Option.Option<C> {
  return (a: A) => {
    const b = self(a);
    return Option.isNone(b) ? Option.none() : Option.some(f(b.value));
  };
}

// NOTE(port): ported as-is: the Kotlin implementation ignores both functions and returns a no-op.
/** @deprecated Legacy code. Don't use it, please. */
export function fixUnit2<A>(_self: (a: A) => Option.Option<void>, _f: () => void): (a: A) => void {
  return (_: A) => {};
}

/** @deprecated Legacy code. Don't use it, please. */
export function forward<T>(): (v: T) => T {
  return (v: T) => v;
}
