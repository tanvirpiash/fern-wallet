import * as Effect from 'effect/Effect';

/**
 * NOTE(port): kotlinx.coroutines `Deferred<T>` as returned by `asyncIo {}`; read it with
 * `yield* deferred.await()`.
 */
export interface Deferred<T> {
  await(): Effect.Effect<T>;
}

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): `suspend fun I.willDo(): O` -> `willDo(input: I): Effect.Effect<O>` (the receiver becomes the
 * parameter); `act(input)` -> `act.invoke(input)`. Dispatchers don't exist in JS, so `io`/`computation`/`ui`
 * just run their argument.
 */
export abstract class Action<I, O> {
  /** @deprecated Legacy code. Don't use it, please. */
  abstract willDo(input: I): Effect.Effect<O>;

  invoke(input: I): Effect.Effect<O> {
    return this.willDo(input);
  }

  protected io<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
    return Effect.suspend(() => action());
  }

  /**
   * NOTE(port): Kotlin runs `async { action() }` inside `withContext(IO)`, which waits for its children, so the
   * returned `Deferred` is always already completed. The port runs `action` and returns a completed `Deferred`.
   */
  protected asyncIo<T>(action: () => Effect.Effect<T>): Effect.Effect<Deferred<T>> {
    return Effect.map(
      Effect.suspend(() => action()),
      (value): Deferred<T> => ({ await: () => Effect.succeed(value) }),
    );
  }

  protected computation<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
    return Effect.suspend(() => action());
  }

  protected ui<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
    return Effect.suspend(() => action());
  }
}
