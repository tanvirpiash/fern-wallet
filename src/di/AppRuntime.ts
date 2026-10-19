/**
 * The app-wide Effect runtime (Hilt's `SingletonComponent`). Built once in `IvyAndroidApp` from the app
 * layer; ViewModels, composables and Android entry points (widgets, workers) run effects through it.
 */
import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import type * as Fiber from 'effect/Fiber';
import type * as Layer from 'effect/Layer';
import * as ManagedRuntime from 'effect/ManagedRuntime';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRuntime = ManagedRuntime.ManagedRuntime<any, never>;

let runtime: AnyRuntime | null = null;

/** Creates and fully builds the runtime (all singletons) before the UI renders. */
export async function initAppRuntime(layer: Layer.Layer<unknown>): Promise<void> {
  if (runtime) return;
  const rt = ManagedRuntime.make(layer as Layer.Layer<unknown, never, never>);
  await rt.runPromise(Effect.void);
  runtime = rt;
}

export function appRuntime(): AnyRuntime {
  if (!runtime) throw new Error('[AppRuntime] not initialized — call initAppRuntime() in IvyAndroidApp first.');
  return runtime;
}

export function isAppRuntimeReady(): boolean {
  return runtime != null;
}

/** Logs failures like an uncaught Kotlin exception would surface (but without crashing the app). */
export function reportExit(label: string, exit: Exit.Exit<unknown, unknown>): void {
  if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
    console.error(`[${label}] failed:\n${Cause.pretty(exit.cause)}`);
  }
}

/** Fire-and-forget (Kotlin `GlobalScope.launch`). Requirements must be satisfied by the app runtime. */
export function runFork<A, E>(effect: Effect.Effect<A, E, never>, label = 'runFork'): Fiber.Fiber<A, E> {
  const fiber = appRuntime().runFork(effect);
  fiber.addObserver((exit) => reportExit(label, exit));
  return fiber;
}

/** Await an effect from non-Effect code (event handlers, native callbacks). */
export function runPromise<A, E>(effect: Effect.Effect<A, E, never>): Promise<A> {
  return appRuntime().runPromise(effect);
}

/** Run a synchronous effect (must not suspend). */
export function runSync<A, E>(effect: Effect.Effect<A, E, never>): A {
  return appRuntime().runSync(effect);
}
