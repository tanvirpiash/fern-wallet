import { valueInjectable, type Injectable } from '@ivy/di/Hilt';
import type { Instant, LocalDate, LocalDateTime, LocalTime } from '@ivy/java/time';
import { toLocalDate, toLocalDateTime, toLocalTime, toUTC } from '@ivy/core/time/clock';

/**
 * NOTE(port): member extensions take the receiver first:
 * `with(timeConverter) { instant.toLocalDateTime() }` → `timeConverter.toLocalDateTime(instant)`.
 *
 * Transitional: only the legacy CSV export (`ExportCsvUseCase`, rewritten by the backup/CSV pass) still takes it; the
 * app's implementation is the plain `@ivy/core/time/clock` functions.
 */
export interface TimeConverter {
  toLocalDateTime(self: Instant): LocalDateTime;
  toLocalDate(self: Instant): LocalDate;
  toLocalTime(self: Instant): LocalTime;

  toUTC(self: LocalDateTime): Instant;
}

export const TimeConverter: Injectable<TimeConverter> = valueInjectable<TimeConverter>(
  'com.ivy.base.time.TimeConverter',
  () => ({ toLocalDateTime, toLocalDate, toLocalTime, toUTC }),
);
