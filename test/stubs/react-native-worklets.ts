/** `react-native-worklets` for unit tests (aliased in vitest.config.mts): there is one thread, so run inline. */
export function scheduleOnRN<A extends unknown[]>(fn: (...args: A) => unknown, ...args: A): void {
  fn(...args);
}
