import { binding, type Injectable } from '@ivy/di/Hilt';
import { BaseHiltBindings } from '../di/BaseHiltBindings';

/**
 * NOTE(port): `kotlin.coroutines.CoroutineContext` — dispatchers don't exist in JS (`withContext(dispatchers.io) { … }`
 * ports to just the inner code), so providers expose plain named markers.
 */
export interface CoroutineContext {
  readonly name: string;
}

export interface DispatchersProvider {
  readonly main: CoroutineContext;
  readonly io: CoroutineContext;
  readonly default: CoroutineContext;
}

export const DispatchersProvider: Injectable<DispatchersProvider> = binding<DispatchersProvider>(
  'com.ivy.base.threading.DispatchersProvider',
  () => BaseHiltBindings.dispatchersProvider,
);
