/**
 * The one-zone rule (`@ivy/core/time/clock`) over the database-backed logic: date dividers, upcoming / overdue,
 * planned-payment generation, CSV import / export and the 8 PM reminder — all in the app zone, at 00:30 and 23:30
 * local time (where the UTC date differs in most zones), in every `ZONE_SCENARIOS` zone.
 */
import { type Instant, LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@ivy/core/db/database';
import { nowInstant, toLocalDate, toUTC } from '@ivy/core/time/clock';
import { toRange, currentMonthPeriod } from '@ivy/core/time/period';
import { accountOverdue, accountUpcoming } from '@ivy/features/accounts/logic/walletAccount';
import { exportCsv } from '@ivy/features/backup/logic/csvExport';
import { overdueByCategory, upcomingByCategory } from '@ivy/features/categories/logic/categoryLogic';
import { overdueTransactions, upcomingTransactions } from '@ivy/features/home/logic/dueTransactions';
import { importSourceCsv } from '@ivy/features/import/logic/csvImporter';
import { ImportType } from '@ivy/features/import/logic/importType';
import { sourceMapping } from '@ivy/features/import/logic/sourceMappings';
import { IntervalType } from '@ivy/features/planned/data/plannedPaymentRules';
import { generatePlannedPayments } from '@ivy/features/planned/logic/plannedPaymentsGenerator';
import { scheduleTransactionReminders } from '@ivy/features/reminder/transactionReminder';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { itemsWithDateDividers, withDateDividers } from '@ivy/features/transactions/logic/history';
import { transactionItem, type HistoryItem } from '@ivy/features/transactions/logic/transactionItem';
import { EXISTING_ACCOUNT, EXISTING_CATEGORY, freshWallet } from './csvImportFixture';
import { closeInMemoryDatabase } from './db/inMemoryDb';
import { scheduledStub } from './stubs/expo-notifications';
import { resetZoneScenario, ZONE_SCENARIOS } from './timeZoneScenarios';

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

const dividerDates = (history: readonly HistoryItem[]) =>
  history.flatMap((it) => ('_tag' in it && it._tag === 'TransactionHistoryDateDivider' ? [it.date.toString()] : []));

/** 2024-03-10: DST starts in Los Angeles (02:00 → 03:00); 2024-03-31: a month end. */
const DAYS = [LocalDate.of(2024, 3, 10), LocalDate.of(2024, 3, 31)];
const TIMES = [LocalTime.of(0, 30), LocalTime.of(23, 30)];
const MOMENTS = DAYS.flatMap((day) => TIMES.map((time) => [day.atTime(time).toString(), day.atTime(time)] as const));

describe.each(ZONE_SCENARIOS)('one zone: %s', (_name, scenario) => {
  beforeEach(async () => {
    await freshWallet();
    scheduledStub.clear();
  });
  afterEach(() => {
    closeInMemoryDatabase();
    resetZoneScenario();
  });

  const local = (dateTime: LocalDateTime): Instant => dateTime.atZone(scenario.appZone).toInstant();

  describe.each(MOMENTS)('now = %s local', (_label, now) => {
    const day = now.toLocalDate();

    it('history: a transaction at 00:30 / 23:30 local sits under its local day', async () => {
      scenario.at(now);
      const early = trn({ dateTime: local(day.atTime(0, 30)) });
      const late = trn({ dateTime: local(day.minusDays(1).atTime(23, 30)) });
      const history = await withDateDividers([early, late], 'USD');
      expect(dividerDates(history)).toEqual([day.toString(), day.minusDays(1).toString()]);
      const legacy = await itemsWithDateDividers(
        [early, late].map((it) => transactionItem(it)),
        'USD',
        async (_a, x) => x,
      );
      expect(dividerDates(legacy)).toEqual([day.toString(), day.minusDays(1).toString()]);
    });

    it('upcoming = due today or later, overdue = due before today (home, account, category)', async () => {
      scenario.at(now);
      // yesterday 23:59 local (UTC may say "today"), today 00:01 / 23:59 local (UTC may say "yesterday" / "tomorrow")
      const yesterday = trn({ dueDate: local(day.minusDays(1).atTime(23, 59)), title: 'yesterday' });
      const todayEarly = trn({ dueDate: local(day.atTime(0, 1)), title: 'today early' });
      const todayLate = trn({ dueDate: local(day.atTime(23, 59)), title: 'today late' });
      for (const it of [yesterday, todayEarly, todayLate]) await transactions.save(it);
      const titles = (list: readonly { title: string | null }[]) => list.map((it) => it.title).sort();

      const month = { from: local(day.withDayOfMonth(1).atStartOfDay()), to: local(day.plusDays(1).atTime(12, 0)) };
      expect(titles((await upcomingTransactions(month, 'USD')).trns)).toEqual(['today early', 'today late']);
      expect(titles((await overdueTransactions(nowInstant(), 'USD')).trns)).toEqual(['yesterday']);

      // the account / category screens: due from now on, after today 00:00 / due before now, before today 00:00
      const later = now.toLocalTime().isBefore(LocalTime.of(0, 1)) ? ['today early', 'today late'] : ['today late'];
      expect(titles((await accountUpcoming(EXISTING_ACCOUNT, month)).trns)).toEqual(later);
      expect(titles((await accountOverdue(EXISTING_ACCOUNT, month)).trns)).toEqual(['yesterday']);
      expect(titles((await upcomingByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(later);
      expect(titles((await overdueByCategory(EXISTING_CATEGORY, month)).trns)).toEqual(['yesterday']);
    });

    it('the current month range holds a transaction at 00:30 on the 1st and 23:30 on the last day', async () => {
      scenario.at(now);
      const range = toRange(currentMonthPeriod(1), 1);
      const first = local(day.withDayOfMonth(1).atTime(0, 30));
      const last = local(day.withDayOfMonth(day.lengthOfMonth()).atTime(23, 30));
      const before = local(day.withDayOfMonth(1).minusDays(1).atTime(23, 30));
      for (const it of [first, last, before]) await transactions.save(trn({ dateTime: it }));
      const inRange = await transactions.findAllBetween(range.from!, range.to!);
      expect(inRange.map((it) => toLocalDate(it.dateTime!).monthValue())).toEqual([day.monthValue(), day.monthValue()]);
    });

    it('the reminder fires at 8 PM in the app zone; today is skipped once something was recorded today', async () => {
      scenario.at(now);
      await scheduleTransactionReminders();
      const at8 = (d: LocalDate) => local(d.atTime(20, 0)).toEpochMilli();
      const first = [...scheduledStub.values()].sort((a, b) => a.identifier.localeCompare(b.identifier))[0];
      const firstDay = now.toLocalTime().isBefore(LocalTime.of(20, 0)) ? day : day.plusDays(1);
      expect(first).toMatchObject({
        identifier: `transaction-reminder-${firstDay.toString()}`,
        trigger: { type: 'date', date: at8(firstDay) },
      });

      // a transaction at 00:30 local today (yesterday in UTC west of Greenwich, tomorrow east of it… or not)
      await transactions.save(trn({ dateTime: local(day.atTime(0, 30)) }));
      scheduledStub.clear();
      await scheduleTransactionReminders();
      expect(scheduledStub.has(`transaction-reminder-${day.toString()}`)).toBe(false);
      expect(scheduledStub.has(`transaction-reminder-${day.plusDays(1).toString()}`)).toBe(true);
    });
  });

  it('planned payments step across month ends at the same local time (Jan 31 00:30 → Feb 29 → Mar 29)', async () => {
    scenario.at(LocalDateTime.of(2024, 1, 20, 12, 0));
    await generatePlannedPayments({
      startDate: local(LocalDateTime.of(2024, 1, 31, 0, 30)),
      intervalN: 1,
      intervalType: IntervalType.MONTH,
      oneTime: false,
      type: TransactionType.EXPENSE,
      accountId: EXISTING_ACCOUNT,
      amount: 5,
      categoryId: null,
      title: 'rent',
      description: null,
      isSynced: false,
      isDeleted: false,
      id: '0b000000-0000-4000-8000-000000000001',
    });
    const due = (await transactions.findAll())
      .map((it) => it.dueDate!.atZone(scenario.appZone).toLocalDateTime().toString())
      .sort();
    expect(due).toHaveLength(37); // 3 × 365 days from the start: through 2027-01-29
    expect(due.slice(0, 4)).toEqual(['2024-01-31T00:30', '2024-02-29T00:30', '2024-03-29T00:30', '2024-04-29T00:30']);
    expect(due.every((it) => it.endsWith('T00:30'))).toBe(true);
  });

  it('CSV import: a wall-clock date is that time in the app zone; the export writes it back unchanged', async () => {
    scenario.at(LocalDateTime.of(2024, 3, 10, 0, 30));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const csv =
      'Date,Type,Category,Amount,Currency,Note,Wallet\n' +
      '15/01/2023 00:30,Expense,Food,2,USD,,Cash\n' +
      '15/01/2023 23:30,Expense,Food,3,USD,,Cash\n';
    await importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), () => undefined);
    const rows = await queryAll<{ dateTime: number }>('SELECT dateTime FROM transactions ORDER BY dateTime');
    expect(rows.map((it) => it.dateTime)).toEqual([
      toUTC(LocalDateTime.of(2023, 1, 15, 0, 30)).toEpochMilli(),
      toUTC(LocalDateTime.of(2023, 1, 15, 23, 30)).toEpochMilli(),
    ]);
    const exported = await exportCsv();
    expect(exported).toContain('2023-01-15T00:30:00,');
    expect(exported).toContain('2023-01-15T23:30:00,');
  });
});
