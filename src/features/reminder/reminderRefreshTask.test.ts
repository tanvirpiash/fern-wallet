import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { resetClock, setClock, toUTC } from '@fern/core/time/clock';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { registeredTasksStub } from '../../../test/stubs/expo-background-task';
import { scheduledStub } from '../../../test/stubs/expo-notifications';
import { runTaskStub } from '../../../test/stubs/expo-task-manager';
import { REMINDER_REFRESH_TASK, registerReminderRefresh } from './reminderRefreshTask';
import { scheduleTransactionReminders } from './transactionReminder';

const ZONE = ZoneId.of('Asia/Dhaka');
const DAY_1 = LocalDateTime.of(2026, 10, 1, 10, 0);

describe('reminder refresh (background task)', () => {
  beforeEach(async () => {
    setClock({ zone: ZONE });
    await openInMemoryDatabase();
    scheduledStub.clear();
    registeredTasksStub.clear();
    Storage.clearSync();
  });
  afterEach(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  it('keeps reminding after two weeks without opening the app', async () => {
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    await scheduleTransactionReminders(DAY_1);
    expect(scheduledStub.has('transaction-reminder-2026-10-20')).toBe(false);

    // 19 days later, the app wasn't opened; the daily background run rebuilds the schedule
    setClock({ now: toUTC(LocalDateTime.of(2026, 10, 20, 9, 0)) });
    expect(await runTaskStub(REMINDER_REFRESH_TASK)).toBe(1);
    expect(scheduledStub.has('transaction-reminder-2026-10-20')).toBe(true);
    expect(scheduledStub.has('transaction-reminder-2026-11-02')).toBe(true);
  });

  it('cancels instead while onboarding is not done (e.g. after "delete all data")', async () => {
    await scheduleTransactionReminders(DAY_1);
    expect(await runTaskStub(REMINDER_REFRESH_TASK)).toBe(1);
    expect(scheduledStub.size).toBe(0);
  });

  it('registers once', async () => {
    await registerReminderRefresh();
    await registerReminderRefresh();
    expect([...registeredTasksStub]).toEqual([REMINDER_REFRESH_TASK]);
  });
});
