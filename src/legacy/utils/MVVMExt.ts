import * as Effect from 'effect/Effect';
import type * as SubscriptionRef from 'effect/SubscriptionRef';
import { CoroutineScope } from '@ivy/kotlin/coroutines';

/** NOTE(port): there is no `LiveData` in the Expo app; `MutableLiveData<T>.asLiveData()` returns its receiver. */
export function asLiveData<T>(self: T): T {
  return self;
}

/** NOTE(port): `MutableStateFlow`/`StateFlow` are both a `SubscriptionRef`; this just returns it. */
export function readOnly<T>(self: SubscriptionRef.SubscriptionRef<T>): SubscriptionRef.SubscriptionRef<T> {
  return self;
}

/** NOTE(port): no Fragments in React Native; a minimal stand-in for `Fragment.arguments`. */
export interface Fragment {
  arguments: Bundle | null;
}

/** NOTE(port): `android.os.Bundle` stand-in. */
export type Bundle = Map<string, unknown>;

export function args(self: Fragment, putArgs: (bundle: Bundle) => void): Fragment {
  const bundle: Bundle = new Map();
  putArgs(bundle);
  self.arguments = bundle;
  return self;
}

export function stringArg(self: Fragment, key: string): string | null {
  const value = self.arguments?.get(key);
  return typeof value === 'string' ? value : null;
}

/** NOTE(port): no dispatchers in JS — runs `action`. */
export function ioThread<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
  return Effect.suspend(() => action());
}

/**
 * NOTE(port): no dispatchers in JS — runs `action` with a fresh `CoroutineScope`. Kotlin's `withContext` waits
 * for `scope.async {}` children; port those as `Effect.all([...], { concurrency: 'unbounded' })` inside `action`.
 */
export function scopedIOThread<T>(action: (scope: CoroutineScope) => Effect.Effect<T>): Effect.Effect<T> {
  return Effect.suspend(() => action(new CoroutineScope('scopedIOThread')));
}

/** NOTE(port): no dispatchers in JS — runs `action`. */
export function computationThread<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
  return Effect.suspend(() => action());
}

/** NOTE(port): no dispatchers in JS — runs `action`. */
export function uiThread<T>(action: () => Effect.Effect<T>): Effect.Effect<T> {
  return Effect.suspend(() => action());
}
