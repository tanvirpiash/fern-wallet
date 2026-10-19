import type * as SubscriptionRef from 'effect/SubscriptionRef';

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): `MutableStateFlow`/`StateFlow` are both a `SubscriptionRef`; this just returns it.
 */
export function readOnly<T>(self: SubscriptionRef.SubscriptionRef<T>): SubscriptionRef.SubscriptionRef<T> {
  return self;
}
