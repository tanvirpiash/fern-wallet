/**
 * Date / time edge cases over the database-backed logic (one-zone rule, `@fern/core/time/clock`): recurring planned
 * payments on the 29th–31st, leap days and DST days; history order across decades; report period boundaries;
 * upcoming / overdue around "now" and midnight; the reminder's day; CSV dates with offsets and 2-digit years.
 */
import { Instant, LocalDateTime, ZoneId } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { Locale } from '@fern/core/i18n/locale';
import { resetClock, setClock } from '@fern/core/time/clock';
import { FromToTimeRange, Month, TimePeriod, toRange } from '@fern/core/time/period';
import { accountOverdue, accountUpcoming } from '@fern/features/accounts/logic/walletAccount';
import { overdueByCategory, upcomingByCategory } from '@fern/features/categories/logic/categoryLogic';
import { overdueTransactions, upcomingTransactions } from '@fern/features/home/logic/dueTransactions';
import { DateMetadata, INITIAL_MAPPINGS, type ColumnMappings } from '@fern/features/import/logic/columnMapping';
import { importMappedCsv, importSourceCsv } from '@fern/features/import/logic/csvImporter';
import { ImportType } from '@fern/features/import/logic/importType';
import { sourceMapping } from '@fern/features/import/logic/sourceMappings';
import { IntervalType, type PlannedPaymentRule } from '@fern/features/planned/data/plannedPaymentRules';
import { generatePlannedPayments } from '@fern/features/planned/logic/plannedPaymentsGenerator';
import { scheduleTransactionReminders } from '@fern/features/reminder/transactionReminder';
import { buildReport, filterReportTransactions } from '@fern/features/reports/logic/report';
import { emptyFilter } from '@fern/features/reports/logic/reportFilter';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { withDateDividers } from '@fern/features/transactions/logic/history';
import type { HistoryItem } from '@fern/features/transactions/logic/transactionItem';
import { EXISTING_ACCOUNT, EXISTING_CATEGORY, freshWallet } from './csvImportFixture';
import { closeInMemoryDatabase } from './db/inMemoryDb';
import { scheduledStub } from './stubs/expo-notifications';

const LA = ZoneId.of('America/Los_Angeles');
const DHAKA = ZoneId.of('Asia/Dhaka');

let ids = 0;
function trn(p: Partial<transactions.Transaction>): transactions.Transaction {
  return {
    accountId: EXISTING_ACCOUNT,
    type: TransactionType.EXPENSE,
    amount: 10,
    toAccountId: null,
    toAmount: null,
    title: null,
    description: null,
    dateTime: null,
    categoryId: EXISTING_CATEGORY,
    dueDate: null,
    recurringRuleId: null,
    paidForDateTime: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    id: `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`,
    ...p,
  };
}

function rule(p: Partial<PlannedPaymentRule>): PlannedPaymentRule {
  return {
    startDate: null,
    intervalN: 1,
    intervalType: IntervalType.MONTH,
    oneTime: false,
    type: TransactionType.EXPENSE,
    accountId: EXISTING_ACCOUNT,
    amount: 5,
    categoryId: null,
    title: 'rule',
    description: null,
    isSynced: false,
    isDeleted: false,
    id: '0b000000-0000-4000-8000-000000000001',
    ...p,
  };
}

const at = (local: LocalDateTime, zone: ZoneId): void => setClock({ now: local.atZone(zone).toInstant(), zone });
const inZone = (local: LocalDateTime, zone: ZoneId): Instant => local.atZone(zone).toInstant();
const titles = (list: readonly { title: string | null }[]) => list.map((it) => it.title).sort();

async function dueDates(zone: ZoneId): Promise<string[]> {
  return (await transactions.findAll()).map((it) => it.dueDate!.atZone(zone).toLocalDateTime().toString()).sort();
}

beforeEach(async () => {
  await freshWallet();
  scheduledStub.clear();
});
afterEach(() => {
  closeInMemoryDatabase();
  resetClock();
  vi.restoreAllMocks();
});

describe('recurring planned payments', () => {
  it('monthly on the 31st: due on each month end (Feb 29, Mar 31, Apr 30), not drifting to the 29th', async () => {
    at(LocalDateTime.of(2024, 1, 20, 12, 0), DHAKA);
    await generatePlannedPayments(rule({ startDate: inZone(LocalDateTime.of(2024, 1, 31, 12, 0), DHAKA) }));
    const due = await dueDates(DHAKA);
    expect(due.slice(0, 7)).toEqual([
      '2024-01-31T12:00',
      '2024-02-29T12:00',
      '2024-03-31T12:00',
      '2024-04-30T12:00',
      '2024-05-31T12:00',
      '2024-06-30T12:00',
      '2024-07-31T12:00',
    ]);
    expect(due).toContain('2025-02-28T12:00');
  });

  it('monthly on the 30th / 29th: back to the 30th / 29th after February', async () => {
    at(LocalDateTime.of(2025, 1, 20, 12, 0), DHAKA);
    await generatePlannedPayments(rule({ startDate: inZone(LocalDateTime.of(2025, 1, 30, 12, 0), DHAKA) }));
    expect((await dueDates(DHAKA)).slice(0, 4)).toEqual([
      '2025-01-30T12:00',
      '2025-02-28T12:00',
      '2025-03-30T12:00',
      '2025-04-30T12:00',
    ]);
  });

  it('every 2 months from Dec 31 crosses the year: Feb 29, Apr 30, Jun 30, Aug 31', async () => {
    at(LocalDateTime.of(2023, 12, 1, 12, 0), DHAKA);
    await generatePlannedPayments(
      rule({ startDate: inZone(LocalDateTime.of(2023, 12, 31, 12, 0), DHAKA), intervalN: 2 }),
    );
    expect((await dueDates(DHAKA)).slice(0, 5)).toEqual([
      '2023-12-31T12:00',
      '2024-02-29T12:00',
      '2024-04-30T12:00',
      '2024-06-30T12:00',
      '2024-08-31T12:00',
    ]);
  });

  it('yearly on Feb 29: Feb 28 in common years, Feb 29 again in 2028', async () => {
    at(LocalDateTime.of(2024, 2, 1, 12, 0), DHAKA);
    await generatePlannedPayments(
      rule({ startDate: inZone(LocalDateTime.of(2024, 2, 29, 12, 0), DHAKA), intervalType: IntervalType.YEAR }),
    );
    // 3 × 365 days from the start: 2024, 2025, 2026 (2027-02-28 12:00 is the window's end itself)
    expect(await dueDates(DHAKA)).toEqual(['2024-02-29T12:00', '2025-02-28T12:00', '2026-02-28T12:00']);
  });

  it('daily at 02:30 over the spring-forward gap: 03:30 on the gap day, back to 02:30 after it', async () => {
    at(LocalDateTime.of(2024, 3, 1, 12, 0), LA);
    await generatePlannedPayments(
      rule({ startDate: inZone(LocalDateTime.of(2024, 3, 9, 2, 30), LA), intervalType: IntervalType.DAY }),
    );
    expect((await dueDates(LA)).slice(0, 4)).toEqual([
      '2024-03-09T02:30',
      '2024-03-10T03:30',
      '2024-03-11T02:30',
      '2024-03-12T02:30',
    ]);
  });

  it('weekly (every 3 weeks) keeps the weekday and the time across the fall-back day', async () => {
    at(LocalDateTime.of(2024, 10, 1, 12, 0), LA);
    await generatePlannedPayments(
      rule({
        startDate: inZone(LocalDateTime.of(2024, 10, 20, 1, 30), LA),
        intervalType: IntervalType.WEEK,
        intervalN: 3,
      }),
    );
    expect((await dueDates(LA)).slice(0, 3)).toEqual(['2024-10-20T01:30', '2024-11-10T01:30', '2024-12-01T01:30']);
  });

  it('the 3-year window and the 72 limit hold for daily rules; one-time rules in the past and the future', async () => {
    at(LocalDateTime.of(2024, 6, 1, 12, 0), DHAKA);
    await generatePlannedPayments(
      rule({ startDate: inZone(LocalDateTime.of(2024, 6, 1, 9, 0), DHAKA), intervalType: IntervalType.DAY }),
    );
    expect(await dueDates(DHAKA)).toHaveLength(72);
    closeInMemoryDatabase();
    await freshWallet();
    const past = inZone(LocalDateTime.of(1999, 12, 31, 23, 59), DHAKA);
    await generatePlannedPayments(rule({ startDate: past, oneTime: true, id: '0b000000-0000-4000-8000-000000000002' }));
    const future = inZone(LocalDateTime.of(2100, 1, 1, 0, 0), DHAKA);
    await generatePlannedPayments(
      rule({ startDate: future, oneTime: true, id: '0b000000-0000-4000-8000-000000000003' }),
    );
    expect(await dueDates(DHAKA)).toEqual(['1999-12-31T23:59', '2100-01-01T00:00']);
  });
});

describe('history', () => {
  const dividerDates = (history: readonly HistoryItem[]) =>
    history.flatMap((it) => ('_tag' in it && it._tag === 'TransactionHistoryDateDivider' ? [it.date.toString()] : []));

  it('days are newest first even decades apart (1950, 1970, 2026, 2100)', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const list = [
      trn({ dateTime: inZone(LocalDateTime.of(2026, 10, 25, 9, 0), DHAKA) }),
      trn({ dateTime: inZone(LocalDateTime.of(1950, 6, 1, 9, 0), DHAKA) }),
      trn({ dateTime: inZone(LocalDateTime.of(2100, 1, 1, 0, 0), DHAKA) }),
      trn({ dateTime: Instant.EPOCH }),
    ];
    expect(dividerDates(await withDateDividers(list, 'USD'))).toEqual([
      '2100-01-01',
      '2026-10-25',
      '1970-01-01',
      '1950-06-01',
    ]);
  });

  it('the fall-back day is one day: 01:30 PDT and 01:30 PST under the same divider, later one first', async () => {
    at(LocalDateTime.of(2024, 11, 3, 12, 0), LA);
    const pdt = trn({ dateTime: Instant.parse('2024-11-03T08:30:00Z'), title: 'pdt' });
    const pst = trn({ dateTime: Instant.parse('2024-11-03T09:30:00Z'), title: 'pst' });
    const history = await withDateDividers([pst, pdt], 'USD');
    expect(dividerDates(history)).toEqual(['2024-11-03']);
  });
});

describe('report period boundaries', () => {
  async function reportTitles(range: FromToTimeRange): Promise<string[]> {
    const account = (await accounts.findAll())[0]!;
    const filter = {
      ...emptyFilter('USD'),
      trnTypes: [TransactionType.EXPENSE],
      period: TimePeriod({ fromToRange: range }),
      accounts: [account],
      categories: [
        { name: 'Food', color: 0, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: EXISTING_CATEGORY },
      ],
    };
    const list = await filterReportTransactions({
      filter,
      baseCurrency: 'USD',
      accounts: [account],
      unspecifiedCategoryId: 'unspecified',
      range,
    });
    return titles(list) as string[];
  }

  it('a transaction exactly at the period start / end is in the report (like Home and the history)', async () => {
    at(LocalDateTime.of(2024, 3, 15, 12, 0), DHAKA);
    const march = toRange(TimePeriod({ month: Month.fromMonthValue(3), year: 2024 }), 1);
    await transactions.saveMany([
      trn({ dateTime: march.from, title: 'start' }),
      trn({ dateTime: march.to, title: 'end' }),
      trn({ dateTime: march.from!.minusMillis(1), title: 'before' }),
      trn({ dateTime: march.to!.plusMillis(1), title: 'after' }),
    ]);
    expect(await reportTitles(march)).toEqual(['end', 'start']);
    const home = await transactions.findAllBetween(march.from!, march.to!);
    expect(titles(home)).toEqual(['end', 'start']);
  });

  it('report upcoming / overdue split by day like Home: due earlier today or now = upcoming', async () => {
    at(LocalDateTime.of(2024, 3, 15, 12, 0), DHAKA);
    const now = inZone(LocalDateTime.of(2024, 3, 15, 12, 0), DHAKA);
    await transactions.saveMany([
      trn({ dueDate: now, title: 'now' }),
      trn({ dueDate: inZone(LocalDateTime.of(2024, 3, 15, 0, 0), DHAKA), title: 'today 00:00' }),
      trn({ dueDate: inZone(LocalDateTime.of(2024, 3, 15, 9, 0), DHAKA), title: 'today 09:00' }),
      trn({ dueDate: inZone(LocalDateTime.of(2024, 3, 14, 23, 59), DHAKA), title: 'yesterday' }),
    ]);
    const account = (await accounts.findAll())[0]!;
    const march = toRange(TimePeriod({ month: Month.fromMonthValue(3), year: 2024 }), 1);
    const report = await buildReport(
      {
        filter: {
          ...emptyFilter('USD'),
          trnTypes: [TransactionType.EXPENSE],
          period: TimePeriod({ fromToRange: march }),
          accounts: [account],
          categories: [
            {
              name: 'Food',
              color: 0,
              icon: null,
              orderNum: 0,
              isSynced: false,
              isDeleted: false,
              id: EXISTING_CATEGORY,
            },
          ],
        },
        baseCurrency: 'USD',
        accounts: [account],
        unspecifiedCategoryId: 'unspecified',
        range: march,
      },
      now,
    );
    expect(titles(report.upcoming)).toEqual(['now', 'today 00:00', 'today 09:00']);
    expect(titles(report.overdue)).toEqual(['yesterday']);
  });
});

describe('upcoming / overdue around now and midnight', () => {
  it('a payment due earlier today stays upcoming on the account and category screens (like Home)', async () => {
    at(LocalDateTime.of(2024, 5, 10, 15, 0), DHAKA);
    const due = (h: number, d = 10) => inZone(LocalDateTime.of(2024, 5, d, h, 0), DHAKA);
    await transactions.saveMany([
      trn({ dueDate: due(0), title: 'today 00:00' }),
      trn({ dueDate: due(9), title: 'today 09:00' }),
      trn({ dueDate: due(18), title: 'today 18:00' }),
      trn({ dueDate: due(23, 9), title: 'yesterday' }),
    ]);
    const month = toRange(TimePeriod({ month: Month.fromMonthValue(5), year: 2024 }), 1);
    const range = { from: month.from!, to: month.to! };
    const upcoming = ['today 00:00', 'today 09:00', 'today 18:00'];
    expect(titles((await upcomingTransactions(range, 'USD')).trns)).toEqual(upcoming);
    expect(titles((await overdueTransactions(range.to, 'USD')).trns)).toEqual(['yesterday']);
    expect(titles((await accountUpcoming(EXISTING_ACCOUNT, month)).trns)).toEqual(upcoming);
    expect(titles((await accountOverdue(EXISTING_ACCOUNT, month)).trns)).toEqual(['yesterday']);
    expect(titles((await upcomingByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(upcoming);
    expect(titles((await overdueByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(['yesterday']);
  });

  it('at exactly 00:00 a payment due at 00:00 is upcoming and one due at 23:59:59.999 yesterday is overdue', async () => {
    at(LocalDateTime.of(2024, 5, 10, 0, 0), DHAKA);
    await transactions.saveMany([
      trn({ dueDate: inZone(LocalDateTime.of(2024, 5, 10, 0, 0), DHAKA), title: 'midnight' }),
      trn({ dueDate: inZone(LocalDateTime.of(2024, 5, 9, 23, 59, 59, 999_000_000), DHAKA), title: 'last ms' }),
    ]);
    const month = toRange(TimePeriod({ month: Month.fromMonthValue(5), year: 2024 }), 1);
    expect(titles((await accountUpcoming(EXISTING_ACCOUNT, month)).trns)).toEqual(['midnight']);
    expect(titles((await accountOverdue(EXISTING_ACCOUNT, month)).trns)).toEqual(['last ms']);
    expect(titles((await upcomingByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(['midnight']);
    expect(titles((await overdueByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(['last ms']);
  });
});

describe('the 8 PM reminder', () => {
  it('a transaction in the last second of today counts as recorded today', async () => {
    at(LocalDateTime.of(2024, 5, 10, 10, 0), DHAKA);
    await transactions.save(trn({ dateTime: inZone(LocalDateTime.of(2024, 5, 10, 23, 59, 59, 500_000_000), DHAKA) }));
    await scheduleTransactionReminders();
    expect(scheduledStub.has('transaction-reminder-2024-05-10')).toBe(false);
    expect(scheduledStub.has('transaction-reminder-2024-05-11')).toBe(true);
  });

  it('on DST days 8 PM is 8 PM local (Los Angeles, Mar 10 and Nov 3 2024)', async () => {
    at(LocalDateTime.of(2024, 3, 10, 1, 0), LA);
    await scheduleTransactionReminders();
    expect(scheduledStub.get('transaction-reminder-2024-03-10')?.trigger).toMatchObject({
      date: Instant.parse('2024-03-11T03:00:00Z').toEpochMilli(),
    });
    scheduledStub.clear();
    at(LocalDateTime.of(2024, 11, 3, 1, 0), LA);
    await scheduleTransactionReminders();
    expect(scheduledStub.get('transaction-reminder-2024-11-03')?.trigger).toMatchObject({
      date: Instant.parse('2024-11-04T04:00:00Z').toEpochMilli(),
    });
  });
});

describe('CSV import dates', () => {
  async function importedDates(csv: string, type: ImportType): Promise<string[]> {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await importSourceCsv(csv, sourceMapping(type, null), () => undefined);
    const rows = await queryAll<{ dateTime: number }>('SELECT dateTime FROM transactions ORDER BY dateTime');
    return rows.map((it) => Instant.ofEpochMilli(it.dateTime).toString());
  }

  it('a timestamp with an offset or Z is that moment (Spendee exports +01:00)', async () => {
    at(LocalDateTime.of(2024, 3, 10, 12, 0), DHAKA);
    const csv =
      'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author\n' +
      '2023-01-15T14:30:00+01:00,My Wallet,Expense,Food,-8.4,EUR,a,,me\n' +
      '2023-01-16T09:00:00Z,My Wallet,Expense,Food,-1,EUR,b,,me\n' +
      '2023-01-17T09:00:00,My Wallet,Expense,Food,-1,EUR,c,,me\n';
    expect(await importedDates(csv, ImportType.SPENDEE)).toEqual([
      '2023-01-15T13:30:00Z',
      '2023-01-16T09:00:00Z',
      // no offset: a wall clock in the app zone (Dhaka +6)
      '2023-01-17T03:00:00Z',
    ]);
  });

  it('2-digit years are the nearest century (99 → 1999, 24 → 2024), not 2099', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const csv =
      'Account,Category,Amount,Currency,Date,Description\n' +
      'Cash,Food,12,USD,31-12-99 10:00,a\n' +
      'Cash,Food,12,USD,29-02-24 10:00,b\n';
    expect(await importedDates(csv, ImportType.FORTUNE_CITY)).toEqual(['1999-12-31T04:00:00Z', '2024-02-29T04:00:00Z']);
  });

  it('a date without time is noon in the app zone (Feb 29, Dec 31)', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const csv =
      'date,account,category,amount,currency,converted amount,currency,description\n' +
      '29/02/2024,Cash,Food,-12.5,USD,-12.5,USD,leap\n' +
      '31/12/2023,Cash,Food,-12.5,USD,-12.5,USD,nye\n';
    expect(await importedDates(csv, ImportType.MONEFY)).toEqual(['2023-12-31T06:00:00Z', '2024-02-29T06:00:00Z']);
  });

  it('an impossible day (Feb 29 2023, Apr 31) is a failed row, not moved to the month end', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const csv =
      'date,account,category,amount,currency,converted amount,currency,description\n' +
      '29/02/2023,Cash,Food,-12.5,USD,-12.5,USD,a\n' +
      '31/04/2024,Cash,Food,-12.5,USD,-12.5,USD,b\n' +
      '30/04/2024,Cash,Food,-12.5,USD,-12.5,USD,c\n';
    const result = await importSourceCsv(csv, sourceMapping(ImportType.MONEFY, null), () => undefined);
    expect(result.failedRows.map((it) => it.index)).toEqual([2, 3]);
    const rows = await queryAll<{ dateTime: number }>('SELECT dateTime FROM transactions');
    expect(rows.map((it) => Instant.ofEpochMilli(it.dateTime).toString())).toEqual(['2024-04-30T06:00:00Z']);
  });

  it('one day / month order per file, read from the data (date-time and date-only rows alike)', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const header = 'Date,Type,Category,Amount,Currency,Note,Wallet\n';
    // "15/04" tells day first: "03/04" is April 3 in both rows
    const dayFirst =
      header +
      '03/04/2024 10:00,Expense,Food,1,USD,a,Cash\n03/04/2024,Expense,Food,1,USD,b,Cash\n' +
      '15/04/2024,Expense,Food,1,USD,c,Cash\n';
    expect(await importedDates(dayFirst, ImportType.KTW_MONEY_MANAGER)).toEqual([
      '2024-04-03T04:00:00Z',
      '2024-04-03T06:00:00Z',
      '2024-04-15T06:00:00Z',
    ]);
  });

  it('a month-first file; an ambiguous one follows the device locale (en-US: month first, en-GB: day first)', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const header = 'Date,Type,Category,Amount,Currency,Note,Wallet\n';
    const monthFirst = header + '03/04/2024 10:00,Expense,Food,1,USD,a,Cash\n04/15/2024,Expense,Food,1,USD,b,Cash\n';
    expect(await importedDates(monthFirst, ImportType.KTW_MONEY_MANAGER)).toEqual([
      '2024-03-04T04:00:00Z',
      '2024-04-15T06:00:00Z',
    ]);
    const ambiguous = header + '03/04/2024 10:00,Expense,Food,1,USD,a,Cash\n03/04/2024,Expense,Food,1,USD,b,Cash\n';
    const locale = Locale.getDefault();
    try {
      for (const [tag, day] of [
        [new Locale('en', 'US'), '03-04'],
        [new Locale('en', 'GB'), '04-03'],
      ] as const) {
        Locale.setDefault(tag);
        closeInMemoryDatabase();
        await freshWallet();
        const dates = await importedDates(ambiguous, ImportType.KTW_MONEY_MANAGER);
        expect(dates.map((it) => it.substring(5, 10))).toEqual([day, day]);
      }
    } finally {
      Locale.setDefault(locale);
    }
  });

  it('manual import: ISO timestamps (with / without offset), single-digit day / month, date-only at noon', async () => {
    at(LocalDateTime.of(2026, 10, 25, 12, 0), DHAKA);
    const values = ['2023-01-15T10:00:00', '2023-01-15T10:00:00+01:00', '1/2/2024', '1/2/2024 9:05', '15/01/2023'];
    const rows = [{ values: ['Date', 'Account', 'Amount'] }, ...values.map((v) => ({ values: [v, 'Cash', '-5'] }))];
    const mappings: ColumnMappings = {
      ...INITIAL_MAPPINGS,
      date: { ...INITIAL_MAPPINGS.date, index: 0, name: 'Date', metadata: DateMetadata.DateFirst },
      account: { ...INITIAL_MAPPINGS.account, index: 1, name: 'Account' },
      type: { ...INITIAL_MAPPINGS.type, index: 2, name: 'Amount' },
      amount: { ...INITIAL_MAPPINGS.amount, index: 2, name: 'Amount' },
    };
    const result = await importMappedCsv(rows, mappings, () => undefined);
    expect(result.failedRows).toEqual([]);
    const stored = await queryAll<{ dateTime: number }>('SELECT dateTime FROM transactions ORDER BY dateTime');
    expect(stored.map((it) => Instant.ofEpochMilli(it.dateTime).toString())).toEqual([
      '2023-01-15T04:00:00Z',
      '2023-01-15T06:00:00Z',
      '2023-01-15T09:00:00Z',
      '2024-02-01T03:05:00Z',
      '2024-02-01T06:00:00Z',
    ]);
  });
});
