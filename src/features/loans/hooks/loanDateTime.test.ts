/**
 * Loan / loan record date and time picking (stubbed native dialogs): a new loan keeps the picked date when the time
 * is picked next (and vice versa); an existing loan's wall clock (`loans.dateTime`) is never shifted, also on DST days.
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Instant, LocalDate, LocalDateTime, LocalTime, ZoneId } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock, toLocalDateTime, toUTC } from '@fern/core/time/clock';
import { decodeDay, decodeTime, encodeDay, encodeTime } from '@fern/core/time/pickers';
import type { Loan } from '../data/loans';
import type { LoanRecord } from '../data/loanRecords';
import { LoanModalData, LoanRecordModalData } from '../logic/modals';
import { pickLoanDate, pickLoanTime, pickRecordDate, pickRecordTime } from './loanDateTime';

type OpenProps = Parameters<typeof DateTimePickerAndroid.open>[0];
const event = { nativeEvent: { timestamp: 0, utcOffset: 0 } } as never;

const DHAKA = ZoneId.of('Asia/Dhaka');
const LA = ZoneId.of('America/Los_Angeles');

/** The next dialog answers with this day / time; records what it was opened with. */
let answer: LocalDate | LocalTime | null = null;
let shown: (LocalDate | LocalTime)[] = [];

beforeEach(() => {
  shown = [];
  vi.spyOn(DateTimePickerAndroid, 'open').mockImplementation((props: OpenProps) => {
    const value = props.value;
    shown.push(props.mode === 'time' ? decodeTime(value) : decodeDay(value));
    if (answer == null) props.onDismiss?.();
    else props.onValueChange?.(event, answer instanceof LocalDate ? encodeDay(answer) : encodeTime(answer));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  resetClock();
  answer = null;
});

const loan = (dateTime: LocalDateTime | null): Loan =>
  ({ id: 'l1', name: 'Loan', amount: 1, type: 'BORROW', dateTime }) as unknown as Loan;
const record = (dateTime: Instant): LoanRecord => ({ id: 'r1', loanId: 'l1', amount: 1, dateTime }) as LoanRecord;

describe('a new loan (no loan in the sheet): the screen keeps the picked date-time', () => {
  it('date, then time: the picked date stays (Kotlin reset it to today)', async () => {
    setClock({ now: LocalDateTime.of(2024, 5, 10, 15, 45).atZone(DHAKA).toInstant(), zone: DHAKA });
    const modal = LoanModalData({ loan: null, baseCurrency: 'USD' });
    let screen = toUTC(LocalDateTime.of(2024, 5, 10, 15, 45));
    const keep = (dt: LocalDateTime) => (screen = toUTC(dt));

    answer = LocalDate.of(2024, 3, 1);
    await pickLoanDate(modal, screen, keep);
    expect(toLocalDateTime(screen).toString()).toBe('2024-03-01T15:45');

    answer = LocalTime.of(9, 0);
    await pickLoanTime(modal, screen, keep);
    expect(toLocalDateTime(screen).toString()).toBe('2024-03-01T09:00');
    // the time dialog opened on the screen's time, the date dialog again on its date
    answer = null;
    await pickLoanDate(modal, screen, keep);
    expect(shown.map(String)).toEqual(['2024-05-10', '15:45', '2024-03-01']);
  });

  it('a new record: time, then date keeps the picked time', async () => {
    setClock({ now: LocalDateTime.of(2024, 5, 10, 15, 45).atZone(DHAKA).toInstant(), zone: DHAKA });
    const modal = LoanRecordModalData({ loanRecord: null, baseCurrency: 'USD' });
    let screen = toUTC(LocalDateTime.of(2024, 5, 10, 15, 45));
    const keep = (dt: LocalDateTime) => (screen = toUTC(dt));
    answer = LocalTime.of(23, 59);
    await pickRecordTime(modal, screen, keep);
    answer = LocalDate.of(2023, 12, 31);
    await pickRecordDate(modal, screen, keep);
    expect(toLocalDateTime(screen).toString()).toBe('2023-12-31T23:59');
  });
});

describe('an existing loan: the stored wall clock', () => {
  it('opens on its date / time and keeps the other half, in any zone, also at 02:30 on a DST gap day', async () => {
    for (const zone of [DHAKA, LA]) {
      setClock({ now: Instant.parse('2024-05-10T12:00:00Z'), zone });
      const modal = LoanModalData({ loan: loan(LocalDateTime.of(2024, 3, 10, 2, 30)), baseCurrency: 'USD' });
      const picked: LocalDateTime[] = [];
      shown = [];
      answer = LocalDate.of(2024, 3, 11);
      await pickLoanDate(modal, Instant.EPOCH, (dt) => picked.push(dt));
      answer = LocalTime.of(7, 5);
      await pickLoanTime(modal, Instant.EPOCH, (dt) => picked.push(dt));
      expect(shown.map(String)).toEqual(['2024-03-10', '02:30']);
      expect(picked.map(String)).toEqual(['2024-03-11T02:30', '2024-03-10T07:05']);
    }
  });

  it('a legacy loan without a date starts from the screen date-time; cancelling changes nothing', async () => {
    setClock({ now: Instant.parse('2024-05-10T12:00:00Z'), zone: DHAKA });
    const modal = LoanModalData({ loan: loan(null), baseCurrency: 'USD' });
    const picked: LocalDateTime[] = [];
    await pickLoanDate(modal, toUTC(LocalDateTime.of(2024, 1, 2, 3, 4)), (dt) => picked.push(dt));
    expect(shown.map(String)).toEqual(['2024-01-02']);
    expect(picked).toEqual([]);
  });

  it('an existing record opens on its moment in the app zone', async () => {
    setClock({ now: Instant.parse('2024-05-10T12:00:00Z'), zone: DHAKA });
    const modal = LoanRecordModalData({
      loanRecord: record(Instant.parse('2024-12-31T18:30:00Z')),
      baseCurrency: 'USD',
    });
    const picked: LocalDateTime[] = [];
    answer = LocalTime.of(8, 0);
    await pickRecordTime(modal, Instant.EPOCH, (dt) => picked.push(dt));
    // 18:30 UTC = 00:30 on Jan 1 in Dhaka
    expect(shown.map(String)).toEqual(['00:30']);
    expect(picked.map(String)).toEqual(['2025-01-01T08:00']);
  });
});
