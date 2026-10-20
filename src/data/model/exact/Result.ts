/**
 * The small `Result` (Kotlin Arrow `Either`) the value-class validators return: `Success` with `success`, or
 * `Failure` with `failure`. Same shape and functions as the `effect/Result` subset the port used (phase C removed the
 * `effect` package); goes away with `src/data/model` (phase C2).
 */
export interface Success<A> {
  readonly _tag: 'Success';
  readonly success: A;
}

export interface Failure<E> {
  readonly _tag: 'Failure';
  readonly failure: E;
}

export type Result<A, E> = Success<A> | Failure<E>;

export function succeed<A>(success: A): Result<A, never> {
  return { _tag: 'Success', success };
}

export function fail<E>(failure: E): Result<never, E> {
  return { _tag: 'Failure', failure };
}

export function isSuccess<A, E>(self: Result<A, E>): self is Success<A> {
  return self._tag === 'Success';
}

export function isFailure<A, E>(self: Result<A, E>): self is Failure<E> {
  return self._tag === 'Failure';
}

export function getOrNull<A, E>(self: Result<A, E>): A | null {
  return isSuccess(self) ? self.success : null;
}

export function mapError<A, E, E2>(self: Result<A, E>, f: (e: E) => E2): Result<A, E2> {
  return isSuccess(self) ? self : fail(f(self.failure));
}

export function match<A, E, B, C = B>(
  self: Result<A, E>,
  cases: { readonly onFailure: (e: E) => B; readonly onSuccess: (a: A) => C },
): B | C {
  return isSuccess(self) ? cases.onSuccess(self.success) : cases.onFailure(self.failure);
}
