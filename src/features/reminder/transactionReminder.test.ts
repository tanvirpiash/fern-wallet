import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock } from '@fern/core/time/clock';
import { execute } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import { channelsStub, permissionStub, scheduledStub } from '../../../test/stubs/expo-notifications';
import {
  cancelTransactionReminders,
  followTransactionReminders,
  requestNotificationPermission,
  requestNotificationPermissionOnce,
  scheduleTransactionReminders,
} from './transactionReminder';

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
    channelsStub.clear();
    permissionStub.reset();
    Storage.clearSync();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    closeInMemoryDatabase();
  });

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

  /** Holds the next `scheduleNotificationAsync` call until `release()`. */
  function holdNextSchedule(): { release: () => void } {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const original = Notifications.scheduleNotificationAsync;
    vi.spyOn(Notifications, 'scheduleNotificationAsync').mockImplementationOnce(async (request) => {
      await gate;
      return original(request);
    });
    return { release };
  }

  it('runs one rebuild at a time: notifications switched off during a rebuild end with no reminders', async () => {
    const held = holdNextSchedule();
    // the rebuild is scheduling (past its "notifications on?" check) when the user switches them off
    const rebuilding = scheduleTransactionReminders(NOW);
    await vi.waitFor(() => expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled());
    prefs.setBoolean(PrefKey.showNotifications, false);
    const cancelling = cancelTransactionReminders();
    held.release();
    await Promise.all([rebuilding, cancelling]);
    expect(scheduledStub.size).toBe(0);
  });

  it('a rebuild after a transaction write waits for the running one (no stale reminder for today)', async () => {
    const held = holdNextSchedule();
    const first = scheduleTransactionReminders(NOW);
    await vi.waitFor(() => expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled());
    await insertTransaction(NOW.minusHours(1));
    const second = scheduleTransactionReminders(NOW);
    held.release();
    await Promise.all([first, second]);
    expect(scheduledStub.has('transaction-reminder-2026-10-20')).toBe(false);
    expect(scheduledStub.size).toBe(13);
  });

  it('a failing rebuild does not block the next one', async () => {
    closeInMemoryDatabase();
    await expect(scheduleTransactionReminders(NOW)).rejects.toThrow();
    await openInMemoryDatabase();
    await scheduleTransactionReminders(NOW);
    expect(scheduledStub.size).toBe(14);
  });

  it('asks for the notification permission once, after creating the channel (Android 13+)', async () => {
    permissionStub.status = 'undetermined';
    expect(await requestNotificationPermission()).toBe(true);
    expect(permissionStub.requests).toEqual([['transaction_reminder']]);
    // granted: no prompt again
    expect(await requestNotificationPermission()).toBe(true);
    expect(permissionStub.requests).toHaveLength(1);
  });

  it('a denied permission: no prompt again, reminders are still scheduled (shown once allowed in system settings)', async () => {
    permissionStub.status = 'undetermined';
    permissionStub.answer = 'denied';
    expect(await requestNotificationPermission()).toBe(false);
    expect(await requestNotificationPermission()).toBe(false);
    expect(permissionStub.requests).toHaveLength(1);
    await scheduleTransactionReminders(NOW);
    expect(scheduledStub.size).toBe(14);
  });

  it('asks once at app start (upgraded from Kotlin, never asked): a dismissed prompt is not shown again', async () => {
    permissionStub.status = 'undetermined';
    permissionStub.answer = 'undetermined'; // dismissed: the system could still ask
    await requestNotificationPermissionOnce();
    expect(permissionStub.requests).toEqual([['transaction_reminder']]);
    expect(prefs.getBoolean(PrefKey.notificationPermissionAsked, false)).toBe(true);
    await requestNotificationPermissionOnce();
    expect(permissionStub.requests).toHaveLength(1);
  });

  it('no prompt at app start when granted, when the system cannot ask, when notifications are off or asked before', async () => {
    await requestNotificationPermissionOnce(); // granted
    permissionStub.status = 'denied';
    permissionStub.canAskAgain = false;
    await requestNotificationPermissionOnce();
    permissionStub.reset();
    permissionStub.status = 'undetermined';
    prefs.setBoolean(PrefKey.showNotifications, false);
    await requestNotificationPermissionOnce();
    expect(permissionStub.requests).toEqual([]);

    // asked before (end of onboarding / Settings): not again at start
    prefs.setBoolean(PrefKey.showNotifications, true);
    permissionStub.answer = 'undetermined';
    await requestNotificationPermission();
    await requestNotificationPermissionOnce();
    expect(permissionStub.requests).toHaveLength(1);
  });
});
