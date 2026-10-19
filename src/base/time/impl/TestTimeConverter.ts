import { ZoneId, type Instant, type LocalDate, type LocalDateTime, type LocalTime } from '@ivy/java/time';
import type { TimeConverter } from '../TimeConverter';

export class TestTimeConverter implements TimeConverter {
  private readonly utcZoneId = ZoneId.of('UTC');

  toLocalDateTime(self: Instant): LocalDateTime {
    return self.atZone(this.utcZoneId).toLocalDateTime();
  }

  toLocalDate(self: Instant): LocalDate {
    return self.atZone(this.utcZoneId).toLocalDate();
  }

  toLocalTime(self: Instant): LocalTime {
    return self.atZone(this.utcZoneId).toLocalTime();
  }

  toUTC(self: LocalDateTime): Instant {
    return self.atZone(this.utcZoneId).toInstant();
  }
}
