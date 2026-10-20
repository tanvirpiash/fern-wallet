import { appContext as androidAppContext, type Context, type StringResId } from '@ivy/android/content/Context';

/**
 * @deprecated Legacy. Will be removed.
 *
 * NOTE(port): `lateinit var` — there's a single application `Context` in the Expo app, so it starts initialized.
 * Assign it with `setAppContext(…)` (ES module bindings can't be assigned from other modules).
 */
export let appContext: Context = androidAppContext;

/** NOTE(port): Kotlin `appContext = value` */
export function setAppContext(value: Context): void {
  appContext = value;
}

/** @deprecated Legacy. Will be removed. */
export function stringRes(id: StringResId, ...args: string[]): string {
  // I don't want strings.xml to handle something different than String at this point
  return appContext.getString(id, ...args);
}

// NOTE(port): Kotlin `refreshWidget(widgetReceiver)` is not ported: the home-screen widgets were removed (user
// decision 2026-10-20).
