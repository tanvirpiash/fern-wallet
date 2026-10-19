import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
// NOTE(port): `java.time.DateTimeException` isn't re-exported by `@ivy/java/time`; it's js-joda's class.
import { DateTimeException } from '@js-joda/core';
import { injectable } from '@ivy/di/Hilt';
import { Instant, ZoneOffset, type LocalDate, type LocalDateTime, type LocalTime } from '@ivy/java/time';
import { INSTANT_MAX_SAFE, INSTANT_MIN_SAFE } from '../TimeRange';
import type { TimeConverter } from '../TimeConverter';
import { TimeProvider } from '../TimeProvider';

export class StandardTimeConverter implements TimeConverter {
  static readonly Tag = Context.Service<StandardTimeConverter>('com.ivy.base.time.impl.StandardTimeConverter');
  static readonly layer: Layer.Layer<StandardTimeConverter> = injectable(
    StandardTimeConverter.Tag,
    () => [TimeProvider] as const,
    (timeZoneProvider) => new StandardTimeConverter(timeZoneProvider),
  );

  constructor(private readonly timeZoneProvider: TimeProvider) {}

  toLocalDateTime(self: Instant): LocalDateTime {
    try {
      const zoneId = this.timeZoneProvider.getZoneId();
      return self.atZone(zoneId).toLocalDateTime();
    } catch (e) {
      if (!(e instanceof DateTimeException)) throw e;
      // This happens when we overflow MIN/MAX for LocalDateTime
      if (self.compareTo(Instant.EPOCH) > 0) {
        return INSTANT_MAX_SAFE.atZone(ZoneOffset.UTC).toLocalDateTime();
      } else {
        return INSTANT_MIN_SAFE.atZone(ZoneOffset.UTC).toLocalDateTime();
      }
    }
  }

  toLocalDate(self: Instant): LocalDate {
    try {
      const zoneId = this.timeZoneProvider.getZoneId();
      return self.atZone(zoneId).toLocalDate();
    } catch (e) {
      if (!(e instanceof DateTimeException)) throw e;
      // This happens when we overflow MIN/MAX for LocalDate
      if (self.compareTo(Instant.EPOCH) > 0) {
        return INSTANT_MAX_SAFE.atZone(ZoneOffset.UTC).toLocalDate();
      } else {
        return INSTANT_MIN_SAFE.atZone(ZoneOffset.UTC).toLocalDate();
      }
    }
  }

  toUTC(self: LocalDateTime): Instant {
    const zoneId = this.timeZoneProvider.getZoneId();
    return self.atZone(zoneId).toInstant();
  }

  toLocalTime(self: Instant): LocalTime {
    return this.toLocalDateTime(self).toLocalTime();
  }
}
