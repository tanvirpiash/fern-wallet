import { ZoneId, type Instant, type ZonedDateTime } from '@ivy/java/time';

/** @deprecated Use the TimeConverter interface via DI */
export function convertToLocal(self: Instant): ZonedDateTime {
  return self.atZone(ZoneId.systemDefault());
}
