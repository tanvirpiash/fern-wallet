import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import type { LocalDate } from '@ivy/java/time';
import { first } from '@ivy/kotlin/collections';
import type { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { R } from '@ivy/R';
import { TimePeriod } from './TimePeriod';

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
      Month({ monthValue: 1, name: stringRes(R.string.january) }),
      Month({ monthValue: 2, name: stringRes(R.string.february) }),
      Month({ monthValue: 3, name: stringRes(R.string.march) }),
      Month({ monthValue: 4, name: stringRes(R.string.april) }),
      Month({ monthValue: 5, name: stringRes(R.string.may) }),
      Month({ monthValue: 6, name: stringRes(R.string.june) }),
      Month({ monthValue: 7, name: stringRes(R.string.july) }),
      Month({ monthValue: 8, name: stringRes(R.string.august) }),
      Month({ monthValue: 9, name: stringRes(R.string.september) }),
      Month({ monthValue: 10, name: stringRes(R.string.october) }),
      Month({ monthValue: 11, name: stringRes(R.string.november) }),
      Month({ monthValue: 12, name: stringRes(R.string.december) }),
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
