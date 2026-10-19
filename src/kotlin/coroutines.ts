/**
 * kotlinx.coroutines -> Effect.
 *
 *   suspend fun f(): T                        -> f(): Effect.Effect<T>  (body: Effect.gen({ self: this }, function* () { … }))
 *   val x = f()            (in suspend code)  -> const x = yield* this.f()
 *   withContext(Dispatchers.IO) { … }         -> just the inner code (dispatchers don't exist in JS)
 *   ioThread { … } / computationThread { … }  -> just the inner code
 *   delay(300)                                -> yield* Effect.sleep('300 millis')
 *   coroutineScope { async { a() }; async { b() } }.awaitAll()
 *                                             -> yield* Effect.all([a(), b()], { concurrency: 'unbounded' })
 *   viewModelScope.launch { … }               -> this.viewModelScope.launch(Effect.gen({ self: this }, function* () { … }))
 *   val job = scope.launch { }; job.cancel()  -> const job = scope.launch(…); job.cancel()
 *   scope.cancel()                            -> scope.cancel()
 *   Mutex().withLock { … }                    -> const mutex = Semaphore.makeUnsafe(1); mutex.withPermits(1)(effect)
 *   try { f() } catch (e: Exception) { … }    -> yield* tryCatch(f(), (e) => …)
 */
import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import { KResult } from './Kotlin';
import { appRuntime, reportExit } from '@ivy/di/AppRuntime';

export interface Job {
  readonly isActive: boolean;
  cancel(): void;
  /** Effect that waits for the job to finish (Kotlin `job.join()`). */
  join(): Effect.Effect<void>;
  /** Kotlin `job.cancelAndJoin()` */
  cancelAndJoin(): Effect.Effect<void>;
}

/**
 * A `CoroutineScope` (e.g. `viewModelScope`, `rememberCoroutineScope()`): launches effects on the app
 * runtime and interrupts all of them on `cancel()`.
 */
export class CoroutineScope {
  private readonly fibers = new Set<Fiber.Fiber<unknown, unknown>>();
  private cancelled = false;

  constructor(private readonly label = 'CoroutineScope') {}

  get isActive(): boolean {
    return !this.cancelled;
  }

  launch<E>(effect: Effect.Effect<unknown, E, never>): Job {
    if (this.cancelled) {
      return { isActive: false, cancel: () => undefined, join: () => Effect.void, cancelAndJoin: () => Effect.void };
    }
    const fiber = appRuntime().runFork(effect) as Fiber.Fiber<unknown, unknown>;
    this.fibers.add(fiber);
    let active = true;
    fiber.addObserver((exit) => {
      active = false;
      this.fibers.delete(fiber);
      reportExit(this.label, exit);
    });
    return {
      get isActive() {
        return active;
      },
      cancel: () => {
        appRuntime().runFork(Fiber.interrupt(fiber));
      },
      join: () => Effect.asVoid(Effect.exit(Fiber.join(fiber))),
      cancelAndJoin: () => Effect.asVoid(Fiber.interrupt(fiber)),
    };
  }

  cancel(): void {
    this.cancelled = true;
    const all = Array.from(this.fibers);
    this.fibers.clear();
    if (all.length > 0) appRuntime().runFork(Fiber.interruptAll(all));
  }
}

/** Kotlin `MainScope()` / `CoroutineScope(SupervisorJob())` */
export function MainScope(label?: string): CoroutineScope {
  return new CoroutineScope(label);
}

/**
 * Kotlin `try { effect } catch (e: Exception) { handler(e) }` around suspend code.
 * Catches typed failures and defects (unchecked exceptions), but not interruption (cancellation), and
 * passes the original error object to the handler.
 */
export function tryCatch<A, E, R, B, E2 = never, R2 = never>(
  effect: Effect.Effect<A, E, R>,
  handler: (e: unknown) => Effect.Effect<B, E2, R2> | B,
): Effect.Effect<A | B, E2, R | R2> {
  return Effect.catchCause(effect, (cause) => {
    if (Cause.hasInterruptsOnly(cause)) return Effect.failCause(cause as Cause.Cause<never>);
    const error = Cause.squash(cause);
    const r = handler(error);
    return Effect.isEffect(r) ? (r as Effect.Effect<B, E2, R2>) : Effect.succeed(r as B);
  });
}

/** Kotlin `runCatching { suspendCall() }` -> `KResult` */
export function runCatchingEffect<A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<KResult<A>, never, R> {
  return tryCatch(
    Effect.map(effect, (a) => KResult.success(a)),
    (e) => KResult.failure<A>(e),
  );
}

/** Kotlin `try { … } finally { … }` around suspend code */
export function tryFinally<A, E, R>(
  effect: Effect.Effect<A, E, R>,
  finalizer: () => void | Effect.Effect<void>,
): Effect.Effect<A, E, R> {
  return Effect.ensuring(
    effect,
    Effect.suspend(() => {
      const r = finalizer();
      return Effect.isEffect(r) ? r : Effect.void;
    }),
  );
}
