/**
 * Transitional bridge (iteration 9) from Expo-native code to the not-yet-migrated Kotlin-shaped code. Goes away with
 * the last legacy caller (phase C).
 *
 *   const balance = await runLegacy(calcWalletBalanceAct.invoke(input))   // an Effect from the old domain
 */
import type * as Effect from 'effect/Effect';
import { appRuntime } from '@ivy/di/AppRuntime';

/** Runs an Effect of the old code (services from the app runtime) and resolves its value. */
export function runLegacy<A, E>(effect: Effect.Effect<A, E, any>): Promise<A> {
  return appRuntime().runPromise(effect);
}
