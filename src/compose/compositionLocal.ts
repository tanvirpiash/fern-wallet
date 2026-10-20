/**
 * Compose `CompositionLocal` on a React context (the part of the old compose runtime that `text` / `image` still
 * use): `LocalX.current` reads it during render, `<LocalX.context value={…}>` provides it.
 */
import { createContext, type Context as ReactContext, use } from 'react';

export class CompositionLocal<T> {
  /** @internal */
  readonly context: ReactContext<T>;
  private readonly defaultFactory: () => T;

  constructor(defaultFactory: () => T) {
    let defaultValue: T;
    try {
      defaultValue = defaultFactory();
    } catch {
      defaultValue = undefined as T;
    }
    this.context = createContext<T>(defaultValue);
    this.defaultFactory = defaultFactory;
  }

  /** `LocalX.current` — must be read during render. */
  get current(): T {
    const v = use(this.context);
    return v === undefined ? this.defaultFactory() : v;
  }
}

export function compositionLocalOf<T>(defaultFactory: () => T): CompositionLocal<T> {
  return new CompositionLocal(defaultFactory);
}
