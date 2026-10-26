import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { execute } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { resetClock, setClock, toUTC } from '@fern/core/time/clock';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { scheduledStub } from '../../../test/stubs/expo-notifications';
import { followTransactionReminders, scheduleTransactionReminders } from './transactionReminder';

const NOW = LocalDateTime.of(2026, 10, 20, 10, 0);
const TODAY = 'transaction-reminder-2026-10-20';
const onboardingDone = () => prefs.getBoolean(PrefKey.onboardingCompleted, false);

/** Lets the 1 s debounce fire and the rebuild finish. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(1000);
  for (let i = 0; i < 20; i++) await vi.advanceTimersByTimeAsync(0);
}

describe('reminders follow the app (followTransactionReminders)', () => {
  beforeAll(() => followTransactionReminders(onboardingDone));
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    setClock({ zone: ZoneId.of('Asia/Dhaka') });
    setClock({ now: toUTC(NOW) });
    await openInMemoryDatabase();
    Storage.clearSync();
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    await settle();
    scheduledStub.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    closeInMemoryDatabase();
    resetClock();
  });
  afterAll(() => scheduledStub.clear());

  it("a transaction for today removes today's reminder (writes debounced into one rebuild)", async () => {
    await scheduleTransactionReminders();
    expect(scheduledStub.has(TODAY)).toBe(true);
    for (let i = 0; i < 3; i++) {
      await execute(
        `INSERT INTO transactions (accountId, type, amount, isSynced, isDeleted, id, dateTime)
         VALUES ('a', 'EXPENSE', 1.0, 0, 0, :id, :dateTime)`,
        { id: `t${i}`, dateTime: toUTC(NOW.minusHours(1)).toEpochMilli() },
      );
    }
    expect(scheduledStub.has(TODAY)).toBe(true);
    await settle();
    expect(scheduledStub.has(TODAY)).toBe(false);
    expect(scheduledStub.size).toBe(13);
  });

  it('"Show notifications" off cancels them, on schedules them again', async () => {
    await scheduleTransactionReminders();
    prefs.setBoolean(PrefKey.showNotifications, false);
    await settle();
    expect(scheduledStub.size).toBe(0);
    prefs.setBoolean(PrefKey.showNotifications, true);
    await settle();
    expect(scheduledStub.size).toBe(14);
  });

  it('a time zone change moves the 8 PM reminders to the new zone', async () => {
    await scheduleTransactionReminders();
    const at = (id: string) => (scheduledStub.get(id)!.trigger as { date: number }).date;
    const berlin = ZoneId.of('Europe/Berlin');
    setClock({ zone: berlin });
    prefs.setString(PrefKey.timeZone, 'Europe/Berlin');
    await settle();
    expect(at('transaction-reminder-2026-10-21')).toBe(
      LocalDateTime.of(2026, 10, 21, 20, 0).atZone(berlin).toInstant().toEpochMilli(),
    );
  });

  it('"Delete all data" (settings cleared, onboarding not done) cancels them; completing onboarding schedules', async () => {
    await scheduleTransactionReminders();
    prefs.clear();
    await settle();
    expect(scheduledStub.size).toBe(0);
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    await settle();
    expect(scheduledStub.size).toBe(14);
  });
});
