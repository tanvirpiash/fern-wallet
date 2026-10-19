import { binds, hiltModule } from '@ivy/di/Hilt';
import { AndroidResourceProvider } from '../resource/AndroidResourceProvider';
import { ResourceProvider } from '../resource/ResourceProvider';
import { DispatchersProvider } from '../threading/DispatchersProvider';
import { IvyDispatchersProvider } from '../threading/IvyDispatchersProvider';
import { TimeConverter } from '../time/TimeConverter';
import { TimeProvider } from '../time/TimeProvider';
import { DeviceTimeProvider } from '../time/impl/DeviceTimeProvider';
import { StandardTimeConverter } from '../time/impl/StandardTimeConverter';

/** @Module @InstallIn(SingletonComponent::class) */
export const BaseHiltBindings = hiltModule({
  /** @Binds */
  dispatchersProvider: () => binds(DispatchersProvider, IvyDispatchersProvider),

  /** @Binds */
  bindTimezoneProvider: () => binds(TimeProvider, DeviceTimeProvider),

  /** @Binds */
  bindTimeConverter: () => binds(TimeConverter, StandardTimeConverter),

  /** @Binds */
  resourceProvider: () => binds(ResourceProvider, AndroidResourceProvider),
});
