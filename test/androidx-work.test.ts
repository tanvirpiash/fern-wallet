import * as Effect from 'effect/Effect';
import Storage from 'expo-sqlite/kv-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appContext, type Context } from '@ivy/android/content/Context';
import {
  BackoffPolicy,
  CoroutineWorker,
  defineUniqueWork,
  ExistingPeriodicWorkPolicy,
  ListenableWorker,
  PeriodicWorkRequestBuilder,
  WorkManager,
  type WorkerParameters,
} from '@ivy/androidx/work';
import { TimeUnit } from '@ivy/java/util';

/**
 * expo-background-task on Android, as far as the WorkManager runtime depends on it: one worker runs every registered
 * task; its interval is the `minimumInterval` of the task registered last; the pending worker is only (re)scheduled
 * when the task count goes 0 → 1 (or by itself after a run), and cancelled when it drops to 0. Re-registering a
 * registered task only updates its options (expo-task-manager `TaskService.registerTask`).
 */
const expo = vi.hoisted(() => ({
  defined: new Map<string, () => Promise<unknown>>(),
  registered: new Map<string, number>(),
  intervalMinutes: 720,
  /** delay (minutes) of the pending worker, null = none */
  pendingDelay: null as number | null,
  running: false,
  cancelledWhileRunning: false,
}));

vi.mock('expo-task-manager', () => ({
  defineTask: (name: string, task: () => Promise<unknown>) => void expo.defined.set(name, task),
  isTaskDefined: (name: string) => expo.defined.has(name),
  isTaskRegisteredAsync: async (name: string) => expo.registered.has(name),
}));

vi.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: async (name: string, options: { minimumInterval: number }) => {
    if (!expo.defined.has(name)) throw new Error(`Task '${name}' is not defined`);
    if (expo.registered.has(name)) {
      expo.registered.set(name, options.minimumInterval);
      return;
    }
    expo.registered.set(name, options.minimumInterval);
    expo.intervalMinutes = options.minimumInterval;
    // scheduleWorker(cancelExisting = true) skips a worker that is already running
    if (expo.registered.size === 1 && !expo.running) expo.pendingDelay = expo.intervalMinutes;
  },
  unregisterTaskAsync: async (name: string) => {
    if (!expo.registered.delete(name)) throw new Error(`Task '${name}' not found`);
    if (expo.registered.size === 0) {
      if (expo.running) expo.cancelledWhileRunning = true;
      expo.pendingDelay = null;
    }
  },
}));

const MINUTE = 60_000;
const START = Date.UTC(2026, 9, 19, 12, 0);

/** `BackgroundTaskScheduler.runTasks` in the background: runs every registered task, then reschedules itself. */
async function runExpoWorker(): Promise<void> {
  expo.running = true;
  expo.pendingDelay = null;
  await Promise.all([...expo.registered.keys()].map((name) => expo.defined.get(name)!()));
  expo.running = false;
  if (!expo.cancelledWhileRunning) expo.pendingDelay = expo.intervalMinutes;
}

function advanceMinutes(minutes: number): void {
  vi.setSystemTime(Date.now() + minutes * MINUTE);
}

/** A worker class whose runs are recorded and whose results come from a queue (default: success). */
function fakeWorker(className: string) {
  const runs: WorkerParameters[] = [];
  const results: ListenableWorker.Result[] = [];
  class FakeWorker extends CoroutineWorker {
    static readonly workerClassName = className;
    static async createWorker(context: Context, params: WorkerParameters): Promise<FakeWorker> {
      return new FakeWorker(context, params);
    }
    override doWork(): Effect.Effect<ListenableWorker.Result> {
      runs.push({ id: this.id, runAttemptCount: this.runAttemptCount });
      return Effect.succeed(results.shift() ?? ListenableWorker.Result.success());
    }
  }
  return { FakeWorker, runs, results };
}

const workManager = () => WorkManager.getInstance(appContext);

beforeEach(() => {
  Storage.clearSync();
  expo.registered.clear();
  expo.intervalMinutes = 720;
  expo.pendingDelay = null;
  expo.running = false;
  expo.cancelledWhileRunning = false;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('androidx.work runtime on expo-background-task', () => {
  it('runs a periodic work right away (first expo interval), then once per period', async () => {
    const drive = fakeWorker('test.DriveWorker');
    defineUniqueWork('DRIVE', () => drive.FakeWorker);

    const request = PeriodicWorkRequestBuilder(drive.FakeWorker, 1, TimeUnit.DAYS).build();
    await workManager().enqueueUniquePeriodicWork('DRIVE', ExistingPeriodicWorkPolicy.UPDATE, request).result;
    expect([...expo.registered.keys()]).toEqual(['DRIVE']);
    expect(expo.pendingDelay).toBe(15);

    advanceMinutes(15);
    await runExpoWorker();
    expect(drive.runs).toEqual([{ id: request.id, runAttemptCount: 0 }]);
    // the running worker wasn't cancelled and reschedules itself one period later
    expect(expo.cancelledWhileRunning).toBe(false);
    expect([...expo.registered.keys()]).toEqual(['DRIVE']);
    expect(expo.pendingDelay).toBe(24 * 60);

    // a run before the next run time (e.g. the worker started for another task) is skipped
    advanceMinutes(60);
    await runExpoWorker();
    expect(drive.runs).toHaveLength(1);
    expect(expo.pendingDelay).toBe(23 * 60);
  });

  it('backs off exponentially after Result.retry() and passes runAttemptCount', async () => {
    const drive = fakeWorker('test.DriveWorker');
    defineUniqueWork('DRIVE', () => drive.FakeWorker);
    drive.results.push(ListenableWorker.Result.retry(), ListenableWorker.Result.retry());

    const request = PeriodicWorkRequestBuilder(drive.FakeWorker, 1, TimeUnit.DAYS)
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)
      .build();
    await workManager().enqueueUniquePeriodicWork('DRIVE', ExistingPeriodicWorkPolicy.UPDATE, request).result;

    advanceMinutes(15);
    await runExpoWorker();
    expect(expo.pendingDelay).toBe(30);

    advanceMinutes(30);
    await runExpoWorker();
    expect(expo.pendingDelay).toBe(60);

    advanceMinutes(60);
    await runExpoWorker();
    expect(drive.runs.map((it) => it.runAttemptCount)).toEqual([0, 1, 2]);
    // success resets the attempts: next period
    expect(expo.pendingDelay).toBe(24 * 60);
    expect(expo.cancelledWhileRunning).toBe(false);
  });

  it('keeps the shared interval at the earliest next run time of all unique works', async () => {
    const drive = fakeWorker('test.DriveWorker');
    const reminder = fakeWorker('test.ReminderWorker');
    defineUniqueWork('DRIVE', () => drive.FakeWorker);
    defineUniqueWork('REMINDER', () => reminder.FakeWorker);

    // the reminder starts at 8 PM (in 3 h), then every 24 h
    await workManager().enqueueUniquePeriodicWork(
      'REMINDER',
      ExistingPeriodicWorkPolicy.KEEP,
      PeriodicWorkRequestBuilder(reminder.FakeWorker, 24, TimeUnit.HOURS)
        .setInitialDelay(3 * 60 * 60, TimeUnit.SECONDS)
        .build(),
    ).result;
    expect(expo.pendingDelay).toBe(3 * 60);

    // enqueued from the app (outside a run): the pending worker is rescheduled to the earlier run
    await workManager().enqueueUniquePeriodicWork(
      'DRIVE',
      ExistingPeriodicWorkPolicy.UPDATE,
      PeriodicWorkRequestBuilder(drive.FakeWorker, 1, TimeUnit.DAYS).build(),
    ).result;
    expect(new Set(expo.registered.keys())).toEqual(new Set(['DRIVE', 'REMINDER']));
    expect(expo.pendingDelay).toBe(15);

    advanceMinutes(15);
    await runExpoWorker();
    expect(drive.runs).toHaveLength(1);
    expect(reminder.runs).toHaveLength(0);
    expect(expo.pendingDelay).toBe(3 * 60 - 15);

    advanceMinutes(3 * 60 - 15);
    await runExpoWorker();
    expect(drive.runs).toHaveLength(1);
    expect(reminder.runs).toHaveLength(1);
    // Drive is due 24 h after its run at 12:15, i.e. 21 h 15 min after 15:00
    expect(expo.pendingDelay).toBe(21 * 60 + 15);
    expect(expo.cancelledWhileRunning).toBe(false);
    expect(new Set(expo.registered.keys())).toEqual(new Set(['DRIVE', 'REMINDER']));
  });

  it('KEEP keeps an existing work, REPLACE starts it over', async () => {
    const reminder = fakeWorker('test.ReminderWorker');
    defineUniqueWork('REMINDER', () => reminder.FakeWorker);
    const enqueue = (policy: ExistingPeriodicWorkPolicy, delayHours: number) =>
      workManager().enqueueUniquePeriodicWork(
        'REMINDER',
        policy,
        PeriodicWorkRequestBuilder(reminder.FakeWorker, 24, TimeUnit.HOURS)
          .setInitialDelay(delayHours, TimeUnit.HOURS)
          .build(),
      ).result;

    await enqueue(ExistingPeriodicWorkPolicy.KEEP, 8);
    await enqueue(ExistingPeriodicWorkPolicy.KEEP, 2);
    expect(expo.pendingDelay).toBe(8 * 60);

    await enqueue(ExistingPeriodicWorkPolicy.REPLACE, 2);
    expect(expo.pendingDelay).toBe(2 * 60);
  });

  it('cancelUniqueWork unregisters the task and reschedules the remaining works', async () => {
    const drive = fakeWorker('test.DriveWorker');
    const reminder = fakeWorker('test.ReminderWorker');
    defineUniqueWork('DRIVE', () => drive.FakeWorker);
    defineUniqueWork('REMINDER', () => reminder.FakeWorker);
    await workManager().enqueueUniquePeriodicWork(
      'REMINDER',
      ExistingPeriodicWorkPolicy.KEEP,
      PeriodicWorkRequestBuilder(reminder.FakeWorker, 24, TimeUnit.HOURS).setInitialDelay(5, TimeUnit.HOURS).build(),
    ).result;
    await workManager().enqueueUniquePeriodicWork(
      'DRIVE',
      ExistingPeriodicWorkPolicy.UPDATE,
      PeriodicWorkRequestBuilder(drive.FakeWorker, 1, TimeUnit.DAYS).build(),
    ).result;
    expect(expo.pendingDelay).toBe(15);

    await workManager().cancelUniqueWork('DRIVE').result;
    expect([...expo.registered.keys()]).toEqual(['REMINDER']);
    expect(expo.pendingDelay).toBe(5 * 60);

    await workManager().cancelUniqueWork('REMINDER').result;
    expect(expo.registered.size).toBe(0);
    expect(expo.pendingDelay).toBeNull();
  });

  it('runs the worker of a task registered without a WorkSpec (app 1.0.0) once', async () => {
    const reminder = fakeWorker('test.ReminderWorker');
    defineUniqueWork('REMINDER', () => reminder.FakeWorker);
    expo.registered.set('REMINDER', 24 * 60);

    await runExpoWorker();
    expect(reminder.runs).toEqual([{ id: 'REMINDER', runAttemptCount: 0 }]);
  });
});
