import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { getCalendars } from 'expo-localization';
import { Context } from '@ivy/android/content/Context';
import { injectable } from '@ivy/di/Hilt';
import { Locale } from '@ivy/java/util';
import type { DevicePreferences } from '@ivy/ui/time/DevicePreferences';

export class AndroidDevicePreferences implements DevicePreferences {
  static readonly Tag = EffectContext.Service<AndroidDevicePreferences>(
    'com.ivy.ui.time.impl.AndroidDevicePreferences',
  );
  static readonly layer: Layer.Layer<AndroidDevicePreferences> = injectable(
    AndroidDevicePreferences.Tag,
    () => [Context] as const,
    (context) => new AndroidDevicePreferences(context),
  );

  constructor(private readonly context: Context) {}

  // NOTE(port): `DateFormat.is24HourFormat(context)` -> the device calendar's 24h clock setting (expo-localization).
  is24HourFormat(): boolean {
    return getCalendars()[0]?.uses24hourClock ?? false;
  }

  locale(): Locale {
    return Locale.getDefault();
  }
}
