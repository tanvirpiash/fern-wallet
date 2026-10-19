/**
 * Deep links (widgets, shortcuts, notifications, `fernwallet://…`) are Kotlin intents: RootActivity hands them to
 * `RootViewModel.start(intent)`, which navigates. Expo Router must not route them itself → the launch link starts on
 * the blank `index` route, links received while running are ignored here.
 */
export function redirectSystemPath({ initial }: { path: string; initial: boolean }): string | null {
  return initial ? '/' : null;
}
