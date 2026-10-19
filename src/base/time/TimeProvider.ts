import { binding, type Injectable } from '@ivy/di/Hilt';
import type { Instant, LocalDate, LocalDateTime, LocalTime, ZoneId } from '@ivy/java/time';
import { BaseHiltBindings } from '../di/BaseHiltBindings';

export interface TimeProvider {
  getZoneId(): ZoneId;
  utcNow(): Instant;
  localNow(): LocalDateTime;
  localDateNow(): LocalDate;
  localTimeNow(): LocalTime;
}

export const TimeProvider: Injectable<TimeProvider> = binding<TimeProvider>(
  'com.ivy.base.time.TimeProvider',
  () => BaseHiltBindings.bindTimezoneProvider,
);
