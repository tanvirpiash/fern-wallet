import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { CoroutineContext, DispatchersProvider } from './DispatchersProvider';

export class IvyDispatchersProvider implements DispatchersProvider {
  static readonly Tag = Context.Service<IvyDispatchersProvider>('com.ivy.base.threading.IvyDispatchersProvider');
  static readonly layer: Layer.Layer<IvyDispatchersProvider> = injectable(
    IvyDispatchersProvider.Tag,
    () => [] as const,
    () => new IvyDispatchersProvider(),
  );

  readonly main: CoroutineContext = { name: 'Dispatchers.Main' };
  readonly io: CoroutineContext = { name: 'Dispatchers.IO' };
  readonly default: CoroutineContext = { name: 'Dispatchers.Default' };
}
