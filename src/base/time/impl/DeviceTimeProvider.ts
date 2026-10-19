import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { Instant, LocalDateTime, ZoneId, type LocalDate, type LocalTime } from '@ivy/java/time';
import type { TimeProvider } from '../TimeProvider';

// @Suppress("UnnecessaryPassThroughClass")
export class DeviceTimeProvider implements TimeProvider {
  static readonly Tag = Context.Service<DeviceTimeProvider>('com.ivy.base.time.impl.DeviceTimeProvider');
  static readonly layer: Layer.Layer<DeviceTimeProvider> = injectable(
    DeviceTimeProvider.Tag,
    () => [] as const,
    () => new DeviceTimeProvider(),
  );

  getZoneId(): ZoneId {
    return ZoneId.systemDefault();
  }

  utcNow(): Instant {
    return Instant.now();
  }

  localNow(): LocalDateTime {
    return LocalDateTime.now();
  }

  localDateNow(): LocalDate {
    return this.localNow().toLocalDate();
  }

  localTimeNow(): LocalTime {
    return this.localNow().toLocalTime();
  }
}
