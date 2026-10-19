import { binding, type Injectable } from '@ivy/di/Hilt';
import type { Instant, LocalDate, LocalDateTime, LocalTime } from '@ivy/java/time';
import { BaseHiltBindings } from '../di/BaseHiltBindings';

/**
 * NOTE(port): member extensions take the receiver first:
 * `with(timeConverter) { instant.toLocalDateTime() }` → `timeConverter.toLocalDateTime(instant)`.
 */
export interface TimeConverter {
  toLocalDateTime(self: Instant): LocalDateTime;
  toLocalDate(self: Instant): LocalDate;
  toLocalTime(self: Instant): LocalTime;

  toUTC(self: LocalDateTime): Instant;
}

export const TimeConverter: Injectable<TimeConverter> = binding<TimeConverter>(
  'com.ivy.base.time.TimeConverter',
  () => BaseHiltBindings.bindTimeConverter,
);
