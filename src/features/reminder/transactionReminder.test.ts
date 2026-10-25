import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { execute } from '@ivy/core/db/database';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { scheduledStub } from '../../../test/stubs/expo-notifications';
import { followTransactionReminders, scheduleTransactionReminders } from './transactionReminder';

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
    await openInMemoryDatabase();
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

  it('reschedules when the app comes to the foreground: the 14-day window moves on, a new device zone is used', async () => {
    let onChange: ((state: string) => void) | null = null;
    vi.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler as (state: string) => void;
      return { remove: () => undefined } as never;
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      followTransactionReminders(() => true);
      expect(onChange).not.toBeNull();

      // 20 days later, the device now in Dhaka
      setClock({ now: LocalDateTime.of(2026, 11, 9, 10, 0).atZone(ZoneId.of('Asia/Dhaka')).toInstant() });
      vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(ZoneId.of('Asia/Dhaka'));
      onChange!('background');
      await vi.advanceTimersByTimeAsync(1500);
      expect(scheduledStub.size).toBe(0);
      onChange!('active');
      await vi.advanceTimersByTimeAsync(1500);
      vi.useRealTimers();
      await vi.waitFor(() => expect(scheduledStub.size).toBe(14));
      expect(scheduledStub.get('transaction-reminder-2026-11-09')?.trigger).toMatchObject({
        date: LocalDateTime.of(2026, 11, 9, 20, 0).atZone(ZoneId.of('Asia/Dhaka')).toInstant().toEpochMilli(),
      });
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
      resetClock();
    }
  });

  it('schedules nothing when notifications are off (and cancels earlier ones)', async () => {
    await scheduleTransactionReminders(NOW);
    prefs.setBoolean(PrefKey.showNotifications, false);
    await scheduleTransactionReminders(NOW);
    expect(scheduledStub.size).toBe(0);
  });
});
