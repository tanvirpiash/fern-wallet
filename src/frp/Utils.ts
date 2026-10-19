import * as Effect from 'effect/Effect';

/** @deprecated Legacy code. Don't use it, please. */
export function sumOfSuspend<A>(self: readonly A[], selector: (a: A) => Effect.Effect<number>): Effect.Effect<number> {
  return Effect.gen(function* () {
    let sum = 0.0;
    for (const item of self) {
      sum += yield* selector(item);
    }
    return sum;
  });
}

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): Kotlin's `filter { predicate(it) }` is an inline lambda calling a suspend function, i.e. the
 * predicate runs sequentially for each element.
 */
export function filterSuspend<A>(
  self: Iterable<A>,
  predicate: (a: A) => Effect.Effect<boolean>,
): Effect.Effect<readonly A[]> {
  return Effect.gen(function* () {
    const out: A[] = [];
    for (const a of self) {
      if (yield* predicate(a)) out.push(a);
    }
    return out;
  });
}
