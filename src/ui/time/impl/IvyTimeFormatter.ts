import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { ResourceProvider } from '@ivy/base/resource/ResourceProvider';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { injectable } from '@ivy/di/Hilt';
import {
  DateTimeFormatter,
  type Instant,
  type LocalDate,
  LocalDateTime,
  type LocalTime,
  ZoneOffset,
} from '@ivy/java/time';
import { R } from '@ivy/R';
import { DevicePreferences } from '@ivy/ui/time/DevicePreferences';
import type { TimeFormatter } from '@ivy/ui/time/TimeFormatter';

export class IvyTimeFormatter implements TimeFormatter {
  static readonly Tag = EffectContext.Service<IvyTimeFormatter>('com.ivy.ui.time.impl.IvyTimeFormatter');
  static readonly layer: Layer.Layer<IvyTimeFormatter> = injectable(
    IvyTimeFormatter.Tag,
    () => [ResourceProvider, TimeProvider, TimeConverter, DevicePreferences] as const,
    (resourceProvider, timeProvider, converter, devicePreferences) =>
      new IvyTimeFormatter(resourceProvider, timeProvider, converter, devicePreferences),
  );

  constructor(
    private readonly resourceProvider: ResourceProvider,
    private readonly timeProvider: TimeProvider,
    private readonly converter: TimeConverter,
    private readonly devicePreferences: DevicePreferences,
  ) {}

  /**
   * NOTE(port): `LocalDateTime.format(style)` and `LocalTime.format()` share one method (dispatch on the receiver).
   */
  format(self: LocalDateTime, style: TimeFormatter.Style): string;
  format(self: LocalTime): string;
  format(self: LocalDateTime | LocalTime, style?: TimeFormatter.Style): string {
    if (self instanceof LocalDateTime) {
      return this.formatLocalDateTime(self, style as TimeFormatter.Style);
    }
    // override fun LocalTime.format(): String
    return DateTimeFormatter.ofPattern(this.localeTimeFormat(), this.devicePreferences.locale()).format(self);
  }

  /** `override fun LocalDateTime.format(style: TimeFormatter.Style): String` */
  private formatLocalDateTime(self: LocalDateTime, style: TimeFormatter.Style): string {
    const dateTime = self;
    const today = this.timeProvider.localDateNow();
    const relativeDay = style.includeWeekDay ? this.getRelativeDay(self, today) : null;
    let pattern = '';
    if (relativeDay == null && style.includeWeekDay) {
      pattern += 'EEE, ';
    }
    pattern += 'MMM d';
    if (dateTime.year() !== today.year()) {
      pattern += ' yyyy';
    }
    if (style._tag === 'DateAndTime') {
      pattern += ' ';
      pattern += this.localeTimeFormat();
    }
    const formatted = DateTimeFormatter.ofPattern(pattern, this.devicePreferences.locale()).format(dateTime);
    let prefix: string | null;
    switch (relativeDay) {
      case IvyTimeFormatter.RelativeDay.Yesterday:
        prefix = this.resourceProvider.getString(R.string.yesterday);
        break;
      case IvyTimeFormatter.RelativeDay.Today:
        prefix = this.resourceProvider.getString(R.string.today);
        break;
      case IvyTimeFormatter.RelativeDay.Tomorrow:
        prefix = this.resourceProvider.getString(R.string.tomorrow);
        break;
      default:
        prefix = null;
    }

    if (prefix != null) {
      return `${prefix}, ${formatted}`;
    } else {
      return formatted;
    }
  }

  private localeTimeFormat(): string {
    if (this.devicePreferences.is24HourFormat()) {
      return 'HH:mm';
    } else {
      return 'h:mm a';
    }
  }

  formatLocal(self: Instant, style: TimeFormatter.Style): string {
    const instant = self;
    const localDateTime = this.converter.toLocalDateTime(instant);
    return this.format(localDateTime, style);
  }

  formatUtc(self: Instant, style: TimeFormatter.Style): string {
    const localDateTime = self.atZone(ZoneOffset.UTC).toLocalDateTime();
    return this.format(localDateTime, style);
  }

  private getRelativeDay(self: LocalDateTime, today: LocalDate): IvyTimeFormatter.RelativeDay | null {
    const date = self.toLocalDate();
    if (date.equals(today)) return IvyTimeFormatter.RelativeDay.Today;
    if (date.equals(today.plusDays(1))) return IvyTimeFormatter.RelativeDay.Tomorrow;
    if (date.equals(today.minusDays(1))) return IvyTimeFormatter.RelativeDay.Yesterday;
    return null;
  }
}

export namespace IvyTimeFormatter {
  export enum RelativeDay {
    Yesterday = 'Yesterday',
    Today = 'Today',
    Tomorrow = 'Tomorrow',
  }
}
