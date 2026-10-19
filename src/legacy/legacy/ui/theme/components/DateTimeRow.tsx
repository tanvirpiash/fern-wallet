import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { LocalTimeFormatter } from '@ivy/design/api/IvyUI';
import type { LocalDate, LocalDateTime, LocalTime } from '@ivy/java/time';
import { convertLocalToUTC, convertUTCToLocal, formatNicely, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { R } from '@ivy/R';
import { IvyOutlinedButton } from '@ivy/wallet/ui/theme/components/IvyOutlinedButton';

export const DateTimeRow = composable(function DateTimeRow({
  dateTime,
  onEditDate,
  onEditTime,
  modifier = Modifier,
}: {
  dateTime: LocalDateTime;
  onEditDate: () => void;
  onEditTime: () => void;
  modifier?: ModifierImpl;
}) {
  const timeFormatter = LocalTimeFormatter.current;

  return (
    <Row modifier={modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <IvyOutlinedButton text={formatNicely(dateTime)} iconStart={R.drawable.ic_date} onClick={onEditDate} />

      <Spacer modifier={Modifier.weight(1)} />

      <IvyOutlinedButton
        text={timeFormatter.format(dateTime.toLocalTime())}
        iconStart={R.drawable.ic_date}
        onClick={onEditTime}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

// The timepicker returns time in UTC, but the date picker returns date in LocalTimeZone
// hence use this method to get both date & time in UTC
/** @deprecated Rework this to use the TimeConverter API */
export function getTrueDate(date: LocalDate, time: LocalTime, convert: boolean = true): LocalDateTime {
  const timeLocal = convert ? convertUTCToLocal(time) : time;

  return convertLocalToUTC(
    timeNowUTC()
      .withYear(date.year())
      .withMonth(date.monthValue())
      .withDayOfMonth(date.dayOfMonth())
      .withHour(timeLocal.hour())
      .withMinute(timeLocal.minute())
      .withSecond(0)
      .withNano(0),
  );
}
