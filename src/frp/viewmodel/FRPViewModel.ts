import * as Effect from 'effect/Effect';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { ViewModel } from '@ivy/compose/viewmodel';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import { readOnly } from './ViewmodelUtils';

/**
 * @deprecated Legacy. Use ComposeViewModel
 *
 * NOTE(port): `MutableStateFlow<S>` / `StateFlow<S>` -> `SubscriptionRef<S>`. Subclasses declare
 * `protected override readonly _state = Effect.runSync(SubscriptionRef.make(initial))`.
 * `abstract suspend fun handleEvent(event: E): suspend () -> S` -> `handleEvent(event: E): Effect.Effect<() => Effect.Effect<S>>`.
 */
export abstract class FRPViewModel<S, E> extends ViewModel {
  protected abstract readonly _state: SubscriptionRef.SubscriptionRef<S>;

  abstract handleEvent(event: E): Effect.Effect<() => Effect.Effect<S>>;

  onEvent(event: E): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();
        const newState = yield* (yield* this.handleEvent(event))();
        yield* SubscriptionRef.set(this._state, newState);
        TestIdlingResource.decrement();
      }),
    );
  }

  state(): SubscriptionRef.SubscriptionRef<S> {
    return readOnly(this._state);
  }

  protected stateVal(): S {
    return SubscriptionRef.getUnsafe(this.state());
  }

  protected updateState(update: (s: S) => Effect.Effect<S>): Effect.Effect<S> {
    return Effect.gen({ self: this }, function* () {
      const newState = yield* update(this.stateVal());
      yield* SubscriptionRef.set(this._state, newState);
      return this.stateVal();
    });
  }

  protected updateStateNonBlocking(update: (s: S) => S): S {
    Effect.runSync(SubscriptionRef.set(this._state, update(this.stateVal())));
    return this.stateVal();
  }
}
