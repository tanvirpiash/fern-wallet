/**
 * Date / time picking for the loan sheets (Kotlin `handleChangeDate` / `handleChangeTime` of the loan view models).
 * The picked value replaces the edited loan's / record's date-time; for a new one the screen keeps it (`dateTime`).
 * Cancelling a dialog changes nothing.
 */
import type { Instant, LocalDateTime } from '@js-joda/core';
import {
  nowInstant,
  nowLocalTime,
  toLocalDate,
  toLocalDateTime,
  toLocalTime,
  toUTC,
  today,
} from '@ivy/core/time/clock';
import { pickDateOfInstant, pickTime } from '@ivy/core/time/pickers';
import type { LoanModalData, LoanRecordModalData } from '../logic/modals';

/** Loan sheet "date": starts at the loan's date (else now) and keeps the loan's time (else now). */
export async function pickLoanDate(
  modal: LoanModalData | null,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const loanDateTime = modal?.loan?.dateTime ?? null;
  const localDate = await pickDateOfInstant(loanDateTime != null ? toUTC(loanDateTime) : nowInstant());
  if (localDate == null) return;
  const localTime = loanDateTime?.toLocalTime() ?? nowLocalTime();
  onPicked(localDate.atTime(localTime));
}

/** Loan sheet "time": starts at the loan's time (else now) and keeps the loan's date (else today). */
export async function pickLoanTime(
  modal: LoanModalData | null,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const loanDateTime = modal?.loan?.dateTime ?? null;
  const localTime = await pickTime({ initial: loanDateTime?.toLocalTime() ?? nowLocalTime() });
  if (localTime == null) return;
  const localDate = loanDateTime?.toLocalDate() ?? today();
  onPicked(localDate.atTime(localTime));
}

/** Record sheet "date": starts at the record's date (else now) and keeps the record's time (else now). */
export async function pickRecordDate(
  modal: LoanRecordModalData | null,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const recordDateTime: Instant | null = modal?.loanRecord?.dateTime ?? null;
  const localDate = await pickDateOfInstant(
    recordDateTime != null ? toUTC(toLocalDateTime(recordDateTime)) : nowInstant(),
  );
  if (localDate == null) return;
  const localTime = recordDateTime != null ? toLocalTime(recordDateTime) : nowLocalTime();
  onPicked(localDate.atTime(localTime));
}

/** Record sheet "time": starts at the record's time (else now) and keeps the record's date (else today). */
export async function pickRecordTime(
  modal: LoanRecordModalData | null,
  onPicked: (dateTime: LocalDateTime) => void,
): Promise<void> {
  const recordDateTime: Instant | null = modal?.loanRecord?.dateTime ?? null;
  const localTime = await pickTime({
    initial: recordDateTime != null ? toLocalTime(recordDateTime) : nowLocalTime(),
  });
  if (localTime == null) return;
  const localDate = recordDateTime != null ? toLocalDate(recordDateTime) : today();
  onPicked(localDate.atTime(localTime));
}
