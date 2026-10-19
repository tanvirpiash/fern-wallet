// NOTE(port): `AtomicInteger` -> a plain number (JS is single-threaded).
let counter = 0;

/** @deprecated Legacy code. Don't use it, please. */
export const TestIdlingResource = {
  /** @deprecated Legacy code. Don't use it, please. */
  increment(): void {},

  /** @deprecated Legacy code. Don't use it, please. */
  decrement(): void {},

  /** @deprecated Legacy code. Don't use it, please. */
  reset(): void {
    counter = 0;
  },

  /** @deprecated Legacy code. Don't use it, please. */
  get(): number {
    return counter;
  },
};
