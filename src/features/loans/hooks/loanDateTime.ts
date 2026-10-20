/**
 * Date / time picking for the loan sheets (Kotlin `handleChangeDate` / `handleChangeTime` of the loan view models).
 * The picked value replaces the edited loan's / record's date-time; for a new one the screen keeps it (`dateTime`).
 */
import type { Instant, LocalDateTime } from '@js-joda/core';
import { timeServices } from '@ivy/fern/components';
import { pickDate, pickTime } from '../logic/legacyBridge';
import type { LoanModalData, LoanRecordModalData } from '../logic/modals';

/** Loan sheet "date": starts at the loan's date (else now) and keeps the loan's time (else now). */
export function pickLoanDate(modal: LoanModalData | null, onPicked: (dateTime: LocalDateTime) => void): void {
  const { converter, provider } = timeServices();
  const loanDateTime = modal?.loan?.dateTime ?? null;
  pickDate(loanDateTime != null ? converter.toUTC(loanDateTime) : provider.utcNow(), (localDate) => {
    const localTime = loanDateTime?.toLocalTime() ?? provider.localTimeNow();
    onPicked(localDate.atTime(localTime));
  });
}

/** Loan sheet "time": starts at the loan's time (else now) and keeps the loan's date (else today). */
export function pickLoanTime(modal: LoanModalData | null, onPicked: (dateTime: LocalDateTime) => void): void {
  const { provider } = timeServices();
  const loanDateTime = modal?.loan?.dateTime ?? null;
  pickTime(loanDateTime?.toLocalTime() ?? provider.localTimeNow(), (localTime) => {
    const localDate = loanDateTime?.toLocalDate() ?? provider.localDateNow();
    onPicked(localDate.atTime(localTime));
  });
}

/** Record sheet "date": starts at the record's date (else now) and keeps the record's time (else now). */
export function pickRecordDate(modal: LoanRecordModalData | null, onPicked: (dateTime: LocalDateTime) => void): void {
  const { converter, provider } = timeServices();
  const recordDateTime: Instant | null = modal?.loanRecord?.dateTime ?? null;
  pickDate(
    recordDateTime != null ? converter.toUTC(converter.toLocalDateTime(recordDateTime)) : provider.utcNow(),
    (localDate) => {
      const localTime = recordDateTime != null ? converter.toLocalTime(recordDateTime) : provider.localTimeNow();
      onPicked(localDate.atTime(localTime));
    },
  );
}

/** Record sheet "time": starts at the record's time (else now) and keeps the record's date (else today). */
export function pickRecordTime(modal: LoanRecordModalData | null, onPicked: (dateTime: LocalDateTime) => void): void {
  const { converter, provider } = timeServices();
  const recordDateTime: Instant | null = modal?.loanRecord?.dateTime ?? null;
  pickTime(recordDateTime != null ? converter.toLocalTime(recordDateTime) : provider.localTimeNow(), (localTime) => {
    const localDate = recordDateTime != null ? converter.toLocalDate(recordDateTime) : provider.localDateNow();
    onPicked(localDate.atTime(localTime));
  });
}
