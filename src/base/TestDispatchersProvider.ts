import { CoroutineScope } from '@ivy/kotlin/coroutines';
import type { CoroutineContext, DispatchersProvider } from './threading/DispatchersProvider';

/** @VisibleForTesting */
export const TestDispatchersProvider: DispatchersProvider = {
  main: { name: 'Dispatchers.Unconfined' } satisfies CoroutineContext,
  io: { name: 'Dispatchers.Unconfined' } satisfies CoroutineContext,
  default: { name: 'Dispatchers.Unconfined' } satisfies CoroutineContext,
};

/**
 * @VisibleForTesting
 *
 * NOTE(port): `CoroutineScope(Dispatchers.Unconfined + CoroutineName("test"))`
 */
export const TestCoroutineScope = new CoroutineScope('test');
