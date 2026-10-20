/**
 * Transitional bridges (iteration 9) from Expo-native code to the not-yet-migrated Kotlin-shaped code. Both go away
 * with the last legacy caller (phase C).
 *
 *   const balance = await runLegacy(calcWalletBalanceAct.invoke(input))   // an Effect from the old domain
 *   const period = useLegacyValue(() => ivyContext.selectedPeriod)         // MobX state of the old app context
 */
import type * as Effect from 'effect/Effect';
import { reaction } from 'mobx';
import { useSyncExternalStore } from 'react';
import { appRuntime } from '@ivy/di/AppRuntime';

/** Runs an Effect of the old code (services from the app runtime) and resolves its value. */
export function runLegacy<A, E>(effect: Effect.Effect<A, E, any>): Promise<A> {
  return appRuntime().runPromise(effect);
}

/**
 * Reads MobX-backed state (old `mutableStateOf` / `IvyWalletCtx`) and re-renders when it changes — plain components
 * aren't MobX observers. `read` must be cheap; equal values (`Object.is`) don't re-render.
 */
export function useLegacyValue<T>(read: () => T): T {
  // re-subscribes when `read` changes identity (cheap: one MobX reaction)
  return useSyncExternalStore((onChange) => reaction(read, onChange), read);
}
