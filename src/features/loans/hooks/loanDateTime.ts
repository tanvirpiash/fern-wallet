/**
 * Date / time picking for the loan sheets (Kotlin `handleChangeDate` / `handleChangeTime` of the loan view models).
 * The picked value replaces the edited loan's / record's date-time; for a new one the screen keeps it (`dateTime`,
 * passed back in as `screenDateTime`). Cancelling a dialog changes nothing.
 *
 * `loans.dateTime` is a wall clock (`@fern/core/time/dbTime`): it is only turned into an instant (`toUTC`) to open the
 * date dialog on its day. NOTE: for a new loan / record Kotlin started from now each time, so picking the date and
 * then the time put the date back to today; here both start from the screen's date-time (the last pick, else now).
 */
import type { Instant, LocalDateTime } from '@js-joda/core';
import { toLocalDate, toLocalDateTime, toLocalTime, toUTC } from '@fern/core/time/clock';
import { pickDateOfInstant, pickTime } from '@fern/core/time/pickers';
import type { LoanModalData, LoanRecordModalData } from '../logic/modals';

/** The loan's date-time, else the screen's (a new loan, or a legacy loan without a date). */
function loanDateTime(modal: LoanModalData | null, screenDateTime: Instant): LocalDateTime {
  return modal?.loan?.dateTime ?? toLocalDateTime(screenDateTime);
}

/** Loan sheet "date": starts at the loan's date and keeps the loan's time (a new loan: the screen's). */
export async function pickLoanDate(
  modal: LoanModalData | null,
  screenDateTime: Instant,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const current = loanDateTime(modal, screenDateTime);
  const localDate = await pickDateOfInstant(toUTC(current));
  if (localDate == null) return;
  onPicked(localDate.atTime(current.toLocalTime()));
}

/** Loan sheet "time": starts at the loan's time and keeps the loan's date (a new loan: the screen's). */
export async function pickLoanTime(
  modal: LoanModalData | null,
  screenDateTime: Instant,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const current = loanDateTime(modal, screenDateTime);
  const localTime = await pickTime({ initial: current.toLocalTime() });
  if (localTime == null) return;
  onPicked(current.toLocalDate().atTime(localTime));
}

/** Record sheet "date": starts at the record's date and keeps the record's time (a new record: the screen's). */
export async function pickRecordDate(
  modal: LoanRecordModalData | null,
  screenDateTime: Instant,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const current = modal?.loanRecord?.dateTime ?? screenDateTime;
  const localDate = await pickDateOfInstant(current);
  if (localDate == null) return;
  onPicked(localDate.atTime(toLocalTime(current)));
}

/** Record sheet "time": starts at the record's time and keeps the record's date (a new record: the screen's). */
export async function pickRecordTime(
  modal: LoanRecordModalData | null,
  screenDateTime: Instant,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const current = modal?.loanRecord?.dateTime ?? screenDateTime;
  const localTime = await pickTime({ initial: toLocalTime(current) });
  if (localTime == null) return;
  onPicked(toLocalDate(current).atTime(localTime));
}
