/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function postDelayed(delayMs: number, run: () => void): void {
  // Handler(Looper.getMainLooper()).postDelayed({ run() }, delayMs)
  setTimeout(() => run(), delayMs);
}
