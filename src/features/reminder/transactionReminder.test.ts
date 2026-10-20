import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execute } from '@ivy/core/db/database';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../test/room/InMemoryRoom';
import { scheduledStub } from '../../../test/stubs/expo-notifications';
import { scheduleTransactionReminders } from './transactionReminder';

const NOW = LocalDateTime.of(2026, 10, 20, 10, 0);
const millis = (t: LocalDateTime) => t.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();

async function insertTransaction(at: LocalDateTime): Promise<void> {
  await execute(
    `INSERT INTO transactions (accountId, type, amount, isSynced, isDeleted, id, dateTime)
     VALUES ('a', 'EXPENSE', 1.0, 0, 0, :id, :dateTime)`,
    { id: `t-${millis(at)}`, dateTime: millis(at) },
  );
}

describe('transaction reminder', () => {
  beforeEach(async () => {
    await inMemoryIvyRoomDatabase();
    scheduledStub.clear();
    Storage.clearSync();
  });
  afterEach(() => closeInMemoryDatabase());

  it('schedules 8 PM reminders for today and the next 13 days', async () => {
    await scheduleTransactionReminders(NOW);
    const ids = [...scheduledStub.keys()].sort();
    expect(ids).toHaveLength(14);
    expect(ids[0]).toBe('transaction-reminder-2026-10-20');
    const first = scheduledStub.get('transaction-reminder-2026-10-20');
    expect(first?.trigger).toMatchObject({ type: 'date', date: millis(LocalDateTime.of(2026, 10, 20, 20, 0)) });
  });

  it('skips today once a transaction is recorded today, and after 8 PM', async () => {
    await insertTransaction(NOW.minusHours(1));
    await scheduleTransactionReminders(NOW);
    expect(scheduledStub.has('transaction-reminder-2026-10-20')).toBe(false);
    expect(scheduledStub.size).toBe(13);

    await scheduleTransactionReminders(LocalDateTime.of(2026, 10, 21, 21, 0));
    expect(scheduledStub.has('transaction-reminder-2026-10-21')).toBe(false);
    expect(scheduledStub.has('transaction-reminder-2026-10-22')).toBe(true);
  });

  it('schedules nothing when notifications are off (and cancels earlier ones)', async () => {
    await scheduleTransactionReminders(NOW);
    prefs.setBoolean(PrefKey.showNotifications, false);
    await scheduleTransactionReminders(NOW);
    expect(scheduledStub.size).toBe(0);
  });
});
