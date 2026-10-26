/**
 * Long JS work (a backup, an import, an export) runs in steps: between them the JS thread lets React commit and the
 * screen take touches, so a progress dialog appears at once and moves, instead of the UI freezing until the end.
 *
 *   setLoading(true);
 *   await yieldToUi();   // the loading state is on screen before the heavy part starts
 */

/** Resolves after the current task: pending renders and events run first. */
export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
