import { binds, hiltModule } from '@ivy/di/Hilt';
import { DevicePreferences } from '@ivy/ui/time/DevicePreferences';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { AndroidDateTimePicker } from '@ivy/ui/time/impl/AndroidDateTimePicker';
import { AndroidDevicePreferences } from '@ivy/ui/time/impl/AndroidDevicePreferences';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { IvyTimeFormatter } from '@ivy/ui/time/impl/IvyTimeFormatter';

// @Module @InstallIn(SingletonComponent::class)
export const IvyUiBindings = hiltModule({
  timeFormatter: () => binds(TimeFormatter, IvyTimeFormatter),

  deviceTimePreferences: () => binds(DevicePreferences, AndroidDevicePreferences),

  dateTimePicker: () => binds(DateTimePicker, AndroidDateTimePicker),
});
