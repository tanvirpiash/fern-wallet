import { Instant, ZoneOffset, type LocalDateTime, type ZonedDateTime } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';

/**
 * NOTE(port): `java.time.format.FormatStyle` and `DateTimeFormatter.ofLocalizedDateTime(style)` are missing from
 * `@ivy/java/time`; this file formats the localized style through `Intl` instead.
 */
export type FormatStyle = 'FULL' | 'LONG' | 'MEDIUM' | 'SHORT';

/** @deprecated Legacy */
export function format(self: ZonedDateTime, style: FormatStyle = 'LONG'): string {
  const intlStyle = style.toLowerCase() as 'full' | 'long' | 'medium' | 'short';
  const zoneId = self.zone().id();
  const epochMillis = self.toInstant().toEpochMilli();
  const locale = Locale.getDefault().toLanguageTag();
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: intlStyle,
      timeStyle: intlStyle,
      timeZone: zoneId === 'SYSTEM' ? undefined : zoneId === 'Z' ? 'UTC' : zoneId,
    }).format(new Date(epochMillis));
  } catch {
    return new Intl.DateTimeFormat(locale, { dateStyle: intlStyle, timeStyle: intlStyle }).format(
      new Date(epochMillis),
    );
  }
}

/** @deprecated Broken legacy code, will deleted */
export function epochMilliToDateTime(self: number): LocalDateTime {
  return Instant.ofEpochMilli(self).atZone(ZoneOffset.UTC).toLocalDateTime();
}

/** @deprecated Broken l egacy code, will deleted */
export function toEpochMilli(self: LocalDateTime): number {
  return self.toInstant(ZoneOffset.UTC).toEpochMilli();
}
