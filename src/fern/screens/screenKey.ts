/**
 * A stable React key per navigation `Screen` object. The nav graph renders the same component type for e.g.
 * account → category detail, so React would reuse the instance (and skip the "on start" effect); keying by the screen
 * object gives every pushed screen a fresh mount. Screen objects keep their identity on the back stack.
 */
const screenKeys = new WeakMap<object, number>();
let nextScreenKey = 1;

export function screenKey(screen: object): number {
  let k = screenKeys.get(screen);
  if (k == null) {
    k = nextScreenKey++;
    screenKeys.set(screen, k);
  }
  return k;
}
