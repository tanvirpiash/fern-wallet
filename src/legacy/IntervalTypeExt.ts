import { IntervalType } from '@ivy/features/planned/data/plannedPaymentRules';
import { ChronoUnit, ZoneOffset, type Instant } from '@ivy/java/time';
import { t } from '@ivy/core/i18n';

export function forDisplay(self: IntervalType, intervalN: number): string {
  const plural = intervalN > 1 || intervalN === 0;
  switch (self) {
    case IntervalType.DAY:
      return plural ? t('days') : t('day');
    case IntervalType.WEEK:
      return plural ? t('weeks') : t('week');
    case IntervalType.MONTH:
      return plural ? t('months') : t('month');
    case IntervalType.YEAR:
      return plural ? t('years') : t('year');
  }
}

export function incrementDate(self: IntervalType, date: Instant, intervalN: number): Instant {
  switch (self) {
    case IntervalType.DAY:
      return date.plus(intervalN, ChronoUnit.DAYS);
    case IntervalType.WEEK:
      return date.plus(intervalN * 7, ChronoUnit.DAYS);
    case IntervalType.MONTH:
      return date.atZone(ZoneOffset.UTC).plusMonths(intervalN).toInstant();
    case IntervalType.YEAR:
      return date.atZone(ZoneOffset.UTC).plusYears(intervalN).toInstant();
  }
}
