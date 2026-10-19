/**
 * `androidx.work` (WorkManager) — unique periodic work, the part the app uses — on `expo-background-task`.
 *
 *   Constraints.Builder()                                  new Constraints.Builder()
 *       .setRequiredNetworkType(NetworkType.CONNECTED)         .setRequiredNetworkType(NetworkType.CONNECTED)
 *       .setRequiresBatteryNotLow(true).build()                .setRequiresBatteryNotLow(true).build()
 *   PeriodicWorkRequestBuilder<W>(1, TimeUnit.DAYS)        PeriodicWorkRequestBuilder(W, 1, TimeUnit.DAYS)
 *       .setConstraints(constraints)                           .setConstraints(constraints)
 *       .setBackoffCriteria(EXPONENTIAL, 30, MINUTES)          .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)
 *       .setInitialDelay(d, TimeUnit.SECONDS)                  .setInitialDelay(d, TimeUnit.SECONDS)
 *       .build()                                               .build()
 *   WorkManager.getInstance(context)                       WorkManager.getInstance(context)
 *       .enqueueUniquePeriodicWork(NAME, UPDATE, request)      .enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, request)
 *   class W(…) : CoroutineWorker(ctx, params)              class W extends CoroutineWorker {
 *     override suspend fun doWork(): Result                  static readonly workerClassName = '<Kotlin FQN>'
 *                                                            static createWorker(ctx, params) { …HiltWorkerFactory… }
 *                                                            override doWork(): Effect.Effect<ListenableWorker.Result> }
 *   (WorkManager's scheduler)                              defineUniqueWork(NAME, () => W)   // module scope
 *
 * NOTE(port): how WorkManager is emulated —
 *  - **Tasks.** Every unique work is an expo-background-task task named after it. expo-task-manager needs the task
 *    defined at module scope on every start (incl. headless), so the module that owns the unique work name calls
 *    `defineUniqueWork(name, () => WorkerClass)` at import time (and is imported from `index.ts`).
 *  - **WorkSpec.** The request (worker class, period, constraints, backoff) and its state (`runAttemptCount`,
 *    `periodCount`, `lastEnqueueTime`) are persisted per unique name in the SharedPreferences `androidx.work.workdb`,
 *    and the next run time is WorkManager's `WorkSpec.calculateNextRunTime()`: right after the first enqueue, one
 *    period after a success/failure, the backoff delay after a `Result.retry()`.
 *  - **Scheduling.** expo-background-task runs every registered task from one worker with one *minimum interval*
 *    (≥ 15 min; the first run also waits one interval). That interval is kept at the delay until the earliest next
 *    run time of all unique works (`syncSchedule`), after every enqueue, cancel and run; a task the worker starts
 *    before its work's next run time skips the run. Timing stays best-effort (Doze, app standby;
 *    expo-background-task also postpones runs while the app is in the foreground).
 *  - **Constraints.** `NetworkType.CONNECTED`: expo-background-task's own WorkManager job always requires a connected
 *    network, so it holds (stricter network types are treated like CONNECTED). `setRequiresBatteryNotLow(true)`:
 *    there is no battery API without adding `expo-battery`, so it can't be checked and is ignored.
 *  - **Results.** `retry()` → backoff (`BackoffPolicy`, delay clamped to [10 s, 5 h]) with `runAttemptCount + 1`;
 *    `success()` / `failure()` of a periodic work → next period, `runAttemptCount` reset. A worker that throws (or
 *    can't be created) counts as `failure()`, like `CoroutineWorker`. The expo task reports `Success`/`Failed`.
 */
import * as Effect from 'effect/Effect';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { appContext, Context } from '@ivy/android/content/Context';
import { TimeUnit } from '@ivy/java/util';
import { UUID } from '@ivy/kotlin/UUID';

// ---------------------------------------------------------------- enums

export enum NetworkType {
  NOT_REQUIRED = 'NOT_REQUIRED',
  CONNECTED = 'CONNECTED',
  UNMETERED = 'UNMETERED',
  NOT_ROAMING = 'NOT_ROAMING',
  METERED = 'METERED',
  TEMPORARILY_UNMETERED = 'TEMPORARILY_UNMETERED',
}

export enum BackoffPolicy {
  EXPONENTIAL = 'EXPONENTIAL',
  LINEAR = 'LINEAR',
}

export enum ExistingPeriodicWorkPolicy {
  /** @deprecated (WorkManager 2.8) use `UPDATE` or `CANCEL_AND_REENQUEUE` */
  REPLACE = 'REPLACE',
  KEEP = 'KEEP',
  UPDATE = 'UPDATE',
  CANCEL_AND_REENQUEUE = 'CANCEL_AND_REENQUEUE',
}

// ---------------------------------------------------------------- Constraints

class ConstraintsBuilder {
  private requiredNetworkType: NetworkType = NetworkType.NOT_REQUIRED;
  private requiresBatteryNotLow = false;

  setRequiredNetworkType(networkType: NetworkType): this {
    this.requiredNetworkType = networkType;
    return this;
  }

  setRequiresBatteryNotLow(requiresBatteryNotLow: boolean): this {
    this.requiresBatteryNotLow = requiresBatteryNotLow;
    return this;
  }

  build(): Constraints {
    return new Constraints(this.requiredNetworkType, this.requiresBatteryNotLow);
  }
}

export class Constraints {
  constructor(
    readonly requiredNetworkType: NetworkType = NetworkType.NOT_REQUIRED,
    readonly requiresBatteryNotLow: boolean = false,
  ) {}

  static readonly NONE = new Constraints();

  /** `Constraints.Builder()` → `new Constraints.Builder()` */
  static readonly Builder = ConstraintsBuilder;
}

export declare namespace Constraints {
  type Builder = ConstraintsBuilder;
}

// ---------------------------------------------------------------- workers

/** `androidx.work.WorkerParameters` (subset) */
export interface WorkerParameters {
  /** the WorkSpec id */
  readonly id: string;
  readonly runAttemptCount: number;
}

/** `ListenableWorker.Result` */
type WorkerResult = { readonly _tag: 'Success' } | { readonly _tag: 'Failure' } | { readonly _tag: 'Retry' };

const SUCCESS: WorkerResult = { _tag: 'Success' };
const FAILURE: WorkerResult = { _tag: 'Failure' };
const RETRY: WorkerResult = { _tag: 'Retry' };

export abstract class ListenableWorker {
  constructor(
    private readonly appContext: Context,
    private readonly workerParams: WorkerParameters,
  ) {}

  get applicationContext(): Context {
    return this.appContext;
  }

  get id(): string {
    return this.workerParams.id;
  }

  get runAttemptCount(): number {
    return this.workerParams.runAttemptCount;
  }

  /** `startWork(): ListenableFuture<Result>` */
  abstract startWork(): Promise<ListenableWorker.Result>;

  /** `ListenableWorker.Result.success()` / `failure()` / `retry()` */
  static readonly Result = {
    success: (): WorkerResult => SUCCESS,
    failure: (): WorkerResult => FAILURE,
    retry: (): WorkerResult => RETRY,
  };
}

export declare namespace ListenableWorker {
  type Result = WorkerResult;
}

/** `androidx.work.CoroutineWorker`: `suspend fun doWork()` → an `Effect` (a defect = a thrown exception). */
export abstract class CoroutineWorker extends ListenableWorker {
  abstract doWork(): Effect.Effect<ListenableWorker.Result>;

  override startWork(): Promise<ListenableWorker.Result> {
    return Effect.runPromise(this.doWork());
  }
}

/**
 * `Class<out ListenableWorker>` — NOTE(port): a worker class carries its Kotlin class name (what WorkManager
 * persists; JS class names don't survive minification) and builds its instances (what `HiltWorkerFactory` does).
 */
export interface WorkerClass<W extends ListenableWorker = ListenableWorker> {
  readonly workerClassName: string;
  createWorker(appContext: Context, workerParameters: WorkerParameters): Promise<W>;
}

// ---------------------------------------------------------------- requests

/** `WorkRequest` constants */
export const WorkRequest = {
  DEFAULT_BACKOFF_DELAY_MILLIS: 30_000,
  MAX_BACKOFF_MILLIS: 5 * 60 * 60 * 1000,
  MIN_BACKOFF_MILLIS: 10_000,
} as const;

/** `androidx.work.impl.model.WorkSpec` — the request part (persisted as JSON). */
interface WorkRequestSpec {
  readonly workerClassName: string;
  readonly initialDelay: number;
  readonly intervalDuration: number;
  readonly requiredNetworkType: NetworkType;
  readonly requiresBatteryNotLow: boolean;
  readonly backoffPolicy: BackoffPolicy;
  readonly backoffDelayDuration: number;
}

class PeriodicWorkRequestBuilderImpl {
  private constraints: Constraints = Constraints.NONE;
  private backoffPolicy: BackoffPolicy = BackoffPolicy.EXPONENTIAL;
  private backoffDelayDuration: number = WorkRequest.DEFAULT_BACKOFF_DELAY_MILLIS;
  private initialDelay = 0;

  constructor(
    private readonly workerClass: WorkerClass,
    private readonly repeatIntervalMillis: number,
  ) {}

  setConstraints(constraints: Constraints): this {
    this.constraints = constraints;
    return this;
  }

  setInitialDelay(duration: number, timeUnit: TimeUnit): this {
    this.initialDelay = timeUnit.toMillis(duration);
    return this;
  }

  setBackoffCriteria(backoffPolicy: BackoffPolicy, backoffDelay: number, timeUnit: TimeUnit): this {
    this.backoffPolicy = backoffPolicy;
    this.backoffDelayDuration = Math.min(
      WorkRequest.MAX_BACKOFF_MILLIS,
      Math.max(WorkRequest.MIN_BACKOFF_MILLIS, timeUnit.toMillis(backoffDelay)),
    );
    return this;
  }

  build(): PeriodicWorkRequest {
    return new PeriodicWorkRequest(UUID.randomUUID(), {
      workerClassName: this.workerClass.workerClassName,
      initialDelay: this.initialDelay,
      // WorkManager raises intervals below the minimum to it (with a warning)
      intervalDuration: Math.max(PeriodicWorkRequest.MIN_PERIODIC_INTERVAL_MILLIS, this.repeatIntervalMillis),
      requiredNetworkType: this.constraints.requiredNetworkType,
      requiresBatteryNotLow: this.constraints.requiresBatteryNotLow,
      backoffPolicy: this.backoffPolicy,
      backoffDelayDuration: this.backoffDelayDuration,
    });
  }
}

export class PeriodicWorkRequest {
  constructor(
    readonly id: string,
    /** @internal */
    readonly workSpec: WorkRequestSpec,
  ) {}

  static readonly MIN_PERIODIC_INTERVAL_MILLIS = 15 * 60 * 1000;

  /** `PeriodicWorkRequest.Builder(W::class.java, repeatInterval, repeatIntervalTimeUnit)` */
  static readonly Builder = class Builder extends PeriodicWorkRequestBuilderImpl {
    constructor(workerClass: WorkerClass, repeatInterval: number, repeatIntervalTimeUnit: TimeUnit) {
      super(workerClass, repeatIntervalTimeUnit.toMillis(repeatInterval));
    }
  };
}

export declare namespace PeriodicWorkRequest {
  type Builder = PeriodicWorkRequestBuilderImpl;
}

/** `PeriodicWorkRequestBuilder<W>(repeatInterval, repeatIntervalTimeUnit)` (work-runtime-ktx; the reified `W` is passed). */
export function PeriodicWorkRequestBuilder(
  workerClass: WorkerClass,
  repeatInterval: number,
  repeatIntervalTimeUnit: TimeUnit,
): PeriodicWorkRequest.Builder {
  return new PeriodicWorkRequest.Builder(workerClass, repeatInterval, repeatIntervalTimeUnit);
}

// ---------------------------------------------------------------- WorkSpec store

/** A persisted unique work: the request + WorkManager's scheduling state. */
interface WorkSpec extends WorkRequestSpec {
  readonly id: string;
  readonly runAttemptCount: number;
  readonly periodCount: number;
  readonly lastEnqueueTime: number;
}

const WORK_DB = 'androidx.work.workdb';

function workDb(context: Context) {
  return context.getSharedPreferences(WORK_DB, Context.MODE_PRIVATE);
}

function parseSpec(raw: string | null): WorkSpec | null {
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as WorkSpec;
  } catch {
    return null;
  }
}

function readSpec(context: Context, uniqueWorkName: string): WorkSpec | null {
  return parseSpec(workDb(context).getString(uniqueWorkName, null));
}

function readAllSpecs(context: Context): Map<string, WorkSpec> {
  const out = new Map<string, WorkSpec>();
  for (const uniqueWorkName of workDb(context).all.keys()) {
    const spec = readSpec(context, uniqueWorkName);
    if (spec != null) out.set(uniqueWorkName, spec);
  }
  return out;
}

function writeSpec(context: Context, uniqueWorkName: string, spec: WorkSpec | null): void {
  const editor = workDb(context).edit();
  (spec != null ? editor.putString(uniqueWorkName, JSON.stringify(spec)) : editor.remove(uniqueWorkName)).commit();
}

/** `WorkSpec.calculateNextRunTime()` (no flex). */
function calculateNextRunTime(spec: WorkSpec): number {
  if (spec.runAttemptCount > 0) {
    // isBackedOff
    const delay =
      spec.backoffPolicy === BackoffPolicy.LINEAR
        ? spec.backoffDelayDuration * spec.runAttemptCount
        : spec.backoffDelayDuration * 2 ** (spec.runAttemptCount - 1);
    return spec.lastEnqueueTime + Math.min(WorkRequest.MAX_BACKOFF_MILLIS, delay);
  }
  return spec.periodCount === 0
    ? spec.lastEnqueueTime + spec.initialDelay
    : spec.lastEnqueueTime + spec.intervalDuration;
}

// ---------------------------------------------------------------- scheduling (expo-background-task)

/** expo-background-task's minimum `minimumInterval` (minutes). */
const MIN_TASK_INTERVAL_MINUTES = 15;

/** Where the interval the expo worker was last scheduled with is kept. */
const SCHEDULER_PREFS = 'androidx.work.scheduler';
const KEY_INTERVAL_MINUTES = 'intervalMinutes';

/**
 * NOTE(port): a no-op task registered for a moment to set expo-background-task's shared interval from inside a run
 * (see `syncSchedule`). Defined at module scope like every task.
 */
const ANCHOR_TASK = 'androidx.work.scheduler';

/** Number of unique works executing right now (inside an expo-background-task run). */
let runningWorks = 0;

/** The expo worker's interval: the delay until the earliest next run time of all unique works (≥ 15 min). */
function targetIntervalMinutes(specs: ReadonlyMap<string, WorkSpec>, now: number): number {
  let delay = Number.POSITIVE_INFINITY;
  for (const spec of specs.values()) delay = Math.min(delay, Math.max(0, calculateNextRunTime(spec) - now));
  return Math.max(MIN_TASK_INTERVAL_MINUTES, Math.ceil(delay / 60_000));
}

/**
 * Keeps every unique work's expo task registered and the expo worker's next run at the earliest next run time.
 *
 * NOTE(port): expo-background-task runs all registered tasks from ONE scheduled worker. Its interval is the
 * `minimumInterval` of the task registered last, and the pending worker is only rescheduled when the number of
 * registered tasks goes from 0 to 1 (otherwise the interval applies when the worker reschedules itself after a run).
 *  - Outside a run (the app enqueues/cancels work): every task is unregistered and registered again with the target
 *    interval, so the pending worker is replaced by one that runs after that delay.
 *  - Inside a run (a task executing): unregistering would cancel the running worker (and the task's completion
 *    callback), so only the interval is changed, by registering and unregistering the anchor task; the worker picks
 *    it up when it reschedules itself at the end of the run.
 */
async function syncSchedule(context: Context, now: number): Promise<void> {
  const specs = readAllSpecs(context);
  const schedulerPrefs = context.getSharedPreferences(SCHEDULER_PREFS, Context.MODE_PRIVATE);
  if (specs.size === 0) {
    schedulerPrefs.edit().remove(KEY_INTERVAL_MINUTES).commit();
    return;
  }
  const target = targetIntervalMinutes(specs, now);
  const names = [...specs.keys()];
  const registered = await Promise.all(names.map((name) => TaskManager.isTaskRegisteredAsync(name)));
  const scheduled = schedulerPrefs.getInt(KEY_INTERVAL_MINUTES, -1);
  if (scheduled === target && registered.every(Boolean)) return;

  if (runningWorks > 0) {
    // Tasks not registered yet can be registered without touching the running worker (the count stays > 0).
    for (const [i, name] of names.entries()) {
      if (!registered[i]) await BackgroundTask.registerTaskAsync(name, { minimumInterval: target });
    }
    await BackgroundTask.registerTaskAsync(ANCHOR_TASK, { minimumInterval: target });
    await BackgroundTask.unregisterTaskAsync(ANCHOR_TASK);
  } else {
    if (await TaskManager.isTaskRegisteredAsync(ANCHOR_TASK)) await BackgroundTask.unregisterTaskAsync(ANCHOR_TASK);
    for (const [i, name] of names.entries()) {
      if (registered[i]) await BackgroundTask.unregisterTaskAsync(name);
    }
    for (const name of names) await BackgroundTask.registerTaskAsync(name, { minimumInterval: target });
  }
  schedulerPrefs.edit().putInt(KEY_INTERVAL_MINUTES, target).commit();
}

// ---------------------------------------------------------------- WorkManager

/** `androidx.work.Operation` (fire-and-forget; `result` completes when the operation is done). */
export interface Operation {
  readonly result: Promise<void>;
}

/** WorkManager runs its operations one after another. */
let operations: Promise<unknown> = Promise.resolve();

function operation(label: string, block: () => Promise<void>): Operation {
  const result = operations.then(block);
  operations = result.catch((e: unknown) => console.error(`[WorkManager] ${label} failed`, e));
  return { result };
}

export class WorkManager {
  private constructor(private readonly context: Context) {}

  private static instance: WorkManager | null = null;

  static getInstance(context: Context): WorkManager {
    WorkManager.instance ??= new WorkManager(context.applicationContext);
    return WorkManager.instance;
  }

  enqueueUniquePeriodicWork(
    uniqueWorkName: string,
    existingPeriodicWorkPolicy: ExistingPeriodicWorkPolicy,
    request: PeriodicWorkRequest,
  ): Operation {
    return operation(`enqueueUniquePeriodicWork(${uniqueWorkName})`, async () => {
      const now = Date.now();
      const existing = readSpec(this.context, uniqueWorkName);
      let spec: WorkSpec;
      if (existing != null && existingPeriodicWorkPolicy === ExistingPeriodicWorkPolicy.KEEP) {
        spec = existing;
      } else if (existing != null && existingPeriodicWorkPolicy === ExistingPeriodicWorkPolicy.UPDATE) {
        // UPDATE keeps the work's id and state (enqueue time, attempts, periods) and takes the new request.
        spec = { ...existing, ...request.workSpec };
      } else {
        // new work, or REPLACE / CANCEL_AND_REENQUEUE: a fresh WorkSpec
        spec = { ...request.workSpec, id: request.id, runAttemptCount: 0, periodCount: 0, lastEnqueueTime: now };
      }
      writeSpec(this.context, uniqueWorkName, spec);
      await syncSchedule(this.context, now);
    });
  }

  cancelUniqueWork(uniqueWorkName: string): Operation {
    return operation(`cancelUniqueWork(${uniqueWorkName})`, async () => {
      writeSpec(this.context, uniqueWorkName, null);
      if (await TaskManager.isTaskRegisteredAsync(uniqueWorkName)) {
        await BackgroundTask.unregisterTaskAsync(uniqueWorkName);
      }
      await syncSchedule(this.context, Date.now());
    });
  }
}

// ---------------------------------------------------------------- execution

const uniqueWorks = new Map<string, () => WorkerClass>();

/**
 * NOTE(port): defines the expo task of a unique work (see the file header). Call it at module scope of the module
 * that owns the unique work name; `workerClass` is read lazily, so it may come from an import cycle.
 */
export function defineUniqueWork(uniqueWorkName: string, workerClass: () => WorkerClass): void {
  uniqueWorks.set(uniqueWorkName, workerClass);
  if (!TaskManager.isTaskDefined(uniqueWorkName)) {
    TaskManager.defineTask(uniqueWorkName, () => executeUniqueWork(uniqueWorkName));
  }
}

if (!TaskManager.isTaskDefined(ANCHOR_TASK)) {
  TaskManager.defineTask(ANCHOR_TASK, async () => BackgroundTask.BackgroundTaskResult.Success);
}

async function runWorker(
  context: Context,
  workerClass: WorkerClass,
  workerParameters: WorkerParameters,
): Promise<ListenableWorker.Result> {
  try {
    const worker = await workerClass.createWorker(context, workerParameters);
    return await worker.startWork();
  } catch (e) {
    console.error(`[WorkManager] Worker ${workerClass.workerClassName} failed`, e);
    return ListenableWorker.Result.failure();
  }
}

function toTaskResult(result: ListenableWorker.Result): BackgroundTask.BackgroundTaskResult {
  return result._tag === 'Success'
    ? BackgroundTask.BackgroundTaskResult.Success
    : BackgroundTask.BackgroundTaskResult.Failed;
}

/** Reschedules after a run (serialized with the WorkManager operations; errors are logged, not thrown). */
function rescheduleAfterRun(context: Context, uniqueWorkName: string): Promise<void> {
  return operation(`schedule after ${uniqueWorkName}`, () => syncSchedule(context, Date.now())).result.catch(
    () => undefined,
  );
}

/** @internal The expo task of a unique work: runs its worker if it's due and updates the WorkSpec (exported for tests). */
export async function executeUniqueWork(
  uniqueWorkName: string,
  context: Context = appContext,
): Promise<BackgroundTask.BackgroundTaskResult> {
  runningWorks++;
  try {
    return await executeUniqueWorkInRun(uniqueWorkName, context);
  } finally {
    runningWorks--;
  }
}

async function executeUniqueWorkInRun(
  uniqueWorkName: string,
  context: Context,
): Promise<BackgroundTask.BackgroundTaskResult> {
  const definition = uniqueWorks.get(uniqueWorkName);
  if (definition == null) return BackgroundTask.BackgroundTaskResult.Failed;
  const workerClass = definition();
  const spec = readSpec(context, uniqueWorkName);
  if (spec == null) {
    // NOTE(port): a task registered by an app version without the WorkSpec store (≤ 1.0.0): run the worker like
    // that version did (one attempt, no backoff); the next enqueue of the unique work adopts the task.
    return toTaskResult(await runWorker(context, workerClass, { id: uniqueWorkName, runAttemptCount: 0 }));
  }
  if (spec.workerClassName !== workerClass.workerClassName) {
    console.error(`[WorkManager] Could not create Worker ${spec.workerClassName}`);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }

  if (Date.now() < calculateNextRunTime(spec)) {
    // Not due yet (the expo worker runs every task and its interval is only a minimum): skip this run.
    await rescheduleAfterRun(context, uniqueWorkName);
    return BackgroundTask.BackgroundTaskResult.Success;
  }

  // Constraints: see the file header (CONNECTED is enforced by expo-background-task, battery-not-low can't be checked).
  // WorkerWrapper.trySetRunning(): the attempt is counted when the worker starts; the worker sees the previous count.
  writeSpec(context, uniqueWorkName, { ...spec, runAttemptCount: spec.runAttemptCount + 1 });
  const result = await runWorker(context, workerClass, { id: spec.id, runAttemptCount: spec.runAttemptCount });

  const current = readSpec(context, uniqueWorkName);
  if (current == null || current.id !== spec.id) {
    // cancelled or replaced while running: the result is dropped
    return toTaskResult(result);
  }
  const finishedAt = Date.now();
  const next: WorkSpec =
    result._tag === 'Retry'
      ? // WorkerWrapper.reschedule()
        { ...current, lastEnqueueTime: finishedAt }
      : // WorkerWrapper.resetPeriodic(): a periodic work's success and failure both wait for the next period
        { ...current, runAttemptCount: 0, periodCount: current.periodCount + 1, lastEnqueueTime: finishedAt };
  writeSpec(context, uniqueWorkName, next);
  await rescheduleAfterRun(context, uniqueWorkName);
  return toTaskResult(result);
}
