import type { LocalDate } from '@ivy/java/time';
import { first } from '@ivy/kotlin/collections';
import type { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { TimePeriod } from './TimePeriod';
import { t } from '@ivy/core/i18n';

/** @Immutable */
export interface Month {
  readonly monthValue: number;
  readonly name: string;
}

export function Month(p: Month): Month {
  return p;
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Month {
  export function monthsList(): Month[] {
    return [
      Month({ monthValue: 1, name: t('january') }),
      Month({ monthValue: 2, name: t('february') }),
      Month({ monthValue: 3, name: t('march') }),
      Month({ monthValue: 4, name: t('april') }),
      Month({ monthValue: 5, name: t('may') }),
      Month({ monthValue: 6, name: t('june') }),
      Month({ monthValue: 7, name: t('july') }),
      Month({ monthValue: 8, name: t('august') }),
      Month({ monthValue: 9, name: t('september') }),
      Month({ monthValue: 10, name: t('october') }),
      Month({ monthValue: 11, name: t('november') }),
      Month({ monthValue: 12, name: t('december') }),
    ];
  }

  export function fromMonthValue(code: number): Month {
    return first(monthsList(), (it) => it.monthValue === code);
  }
}

export function toDate(self: Month): LocalDate {
  return dateNowUTC().withMonth(self.monthValue);
}

export function incrementMonthPeriod(
  self: Month,
  ivyContext: IvyWalletCtx,
  increment: number,
  year: number,
): TimePeriod {
  const incrementedMonth = toDate(self).withYear(year).plusMonths(increment);
  const incrementedPeriod = TimePeriod({
    month: Month.fromMonthValue(incrementedMonth.monthValue()),
    year: incrementedMonth.year(),
  });
  ivyContext.updateSelectedPeriodInMemory(incrementedPeriod);
  return incrementedPeriod;
}

export function toTimePeriod(self: Month): TimePeriod {
  return TimePeriod({
    month: self,
  });
}
