import { binds, hiltModule } from '@ivy/di/Hilt';
import { DevicePreferences } from '@ivy/ui/time/DevicePreferences';
import { AndroidDevicePreferences } from '@ivy/ui/time/impl/AndroidDevicePreferences';

// @Module @InstallIn(SingletonComponent::class)
export const IvyUiBindings = hiltModule({
  deviceTimePreferences: () => binds(DevicePreferences, AndroidDevicePreferences),
});
