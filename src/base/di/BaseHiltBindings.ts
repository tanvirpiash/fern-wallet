import { binds, hiltModule } from '@ivy/di/Hilt';
import { AndroidResourceProvider } from '../resource/AndroidResourceProvider';
import { ResourceProvider } from '../resource/ResourceProvider';
import { DispatchersProvider } from '../threading/DispatchersProvider';
import { IvyDispatchersProvider } from '../threading/IvyDispatchersProvider';

/** @Module @InstallIn(SingletonComponent::class) */
export const BaseHiltBindings = hiltModule({
  /** @Binds */
  dispatchersProvider: () => binds(DispatchersProvider, IvyDispatchersProvider),

  /** @Binds */
  resourceProvider: () => binds(ResourceProvider, AndroidResourceProvider),
});
