import type { Locale } from '@ivy/java/util';
import { binding, type Injectable } from '@ivy/di/Hilt';
import { IvyUiBindings } from '@ivy/ui/di/IvyUiBindings';

export interface DevicePreferences {
  is24HourFormat(): boolean;
  locale(): Locale;
}

export const DevicePreferences: Injectable<DevicePreferences> = binding<DevicePreferences>(
  'com.ivy.ui.time.DevicePreferences',
  () => IvyUiBindings.deviceTimePreferences,
);
