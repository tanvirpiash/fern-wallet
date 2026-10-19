import * as Effect from 'effect/Effect';
import { Action } from './Action';

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): `protected abstract suspend fun I.compose(): (suspend () -> O)` ->
 * `protected abstract compose(input: I): () => Effect.Effect<O>`; implicit receiver access inside `compose`
 * (`x`, `this.x` meaning the input) becomes `input.x`. `dispatcher()` is kept for structure but has no effect
 * (no dispatchers in JS).
 */
export abstract class FPAction<I, O> extends Action<I, O> {
  /** @deprecated Legacy code. Don't use it, please. */
  protected abstract compose(input: I): () => Effect.Effect<O>;

  /** @deprecated Legacy code. Don't use it, please. */
  protected dispatcher(): string {
    return 'Dispatchers.IO';
  }

  /** @deprecated Legacy code. Don't use it, please. */
  override willDo(input: I): Effect.Effect<O> {
    return Effect.suspend(() => this.compose(input)());
  }
}
