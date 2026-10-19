import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { mutableStateOf } from '@ivy/compose/runtime';
import { injectable } from '@ivy/di/Hilt';
import { kEquals } from '@ivy/kotlin/equals';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Screen } from './Screen';

/**
 * `MutableMap<Screen, V>` with Kotlin data-class key equality (`kEquals`), like a Kotlin `HashMap`
 * keyed by data classes / data objects.
 */
export interface ScreenMap<V> {
  get(key: Screen | null): V | null;
  set(key: Screen, value: V): void;
  remove(key: Screen): V | null;
  containsKey(key: Screen | null): boolean;
  getOrDefault(key: Screen | null, defaultValue: V): V;
  clear(): void;
  readonly size: number;
}

class ScreenMapImpl<V> implements ScreenMap<V> {
  private readonly entries: { key: Screen; value: V }[] = [];

  private indexOf(key: Screen | null): number {
    if (key == null) return -1;
    return this.entries.findIndex((e) => kEquals(e.key, key));
  }

  get(key: Screen | null): V | null {
    const i = this.indexOf(key);
    return i < 0 ? null : this.entries[i].value;
  }

  set(key: Screen, value: V): void {
    const i = this.indexOf(key);
    if (i < 0) this.entries.push({ key, value });
    else this.entries[i] = { key: this.entries[i].key, value };
  }

  remove(key: Screen): V | null {
    const i = this.indexOf(key);
    if (i < 0) return null;
    const [removed] = this.entries.splice(i, 1);
    return removed.value;
  }

  containsKey(key: Screen | null): boolean {
    return this.indexOf(key) >= 0;
  }

  getOrDefault(key: Screen | null, defaultValue: V): V {
    const i = this.indexOf(key);
    return i < 0 ? defaultValue : this.entries[i].value;
  }

  clear(): void {
    this.entries.length = 0;
  }

  get size(): number {
    return this.entries.length;
  }
}

/**
 * NOTE(port): Kotlin has both a property `onBackPressed: MutableMap<Screen, () -> Boolean>` and a method
 * `fun onBackPressed(): Boolean`. In TS `onBackPressed` is a callable map, so both call sites keep their syntax:
 *   nav.onBackPressed[screen] = { … }   ->  nav.onBackPressed.set(screen, () => …)
 *   nav.onBackPressed()                 ->  nav.onBackPressed()
 */
export type OnBackPressed = (() => boolean) & ScreenMap<() => boolean>;

// @Stable
// @Singleton
export class Navigation {
  static readonly Tag = EffectContext.Service<Navigation>('com.ivy.navigation.Navigation');
  static readonly layer: Layer.Layer<Navigation> = injectable(
    Navigation.Tag,
    () => [] as const,
    () => new Navigation(),
  );

  private readonly _currentScreen = mutableStateOf<Screen | null>(null);

  get currentScreen(): Screen | null {
    return this._currentScreen.value;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  readonly modalBackHandling: Navigation.ModalBackHandler[] = [];

  /** @deprecated Legacy code. Use Compose `BackHandler {}` instead. */
  readonly onBackPressed: OnBackPressed;

  private readonly backStack: Screen[] = [];
  private _lastScreen: Screen | null = null;

  get lastScreen(): Screen | null {
    return this._lastScreen;
  }

  constructor() {
    const map = new ScreenMapImpl<() => boolean>();
    const fn = (): boolean => this.onBackPressedImpl();
    this.onBackPressed = Object.assign(fn, {
      get: (key: Screen | null) => map.get(key),
      set: (key: Screen, value: () => boolean) => map.set(key, value),
      remove: (key: Screen) => map.remove(key),
      containsKey: (key: Screen | null) => map.containsKey(key),
      getOrDefault: (key: Screen | null, defaultValue: () => boolean) => map.getOrDefault(key, defaultValue),
      clear: () => map.clear(),
    }) as OnBackPressed;
    Object.defineProperty(this.onBackPressed, 'size', { get: () => map.size });
  }

  /** @deprecated Legacy code. Don't use it, please. */
  lastModalBackHandlerId(): UUID | null {
    if (this.modalBackHandling.length === 0) {
      return null;
    } else {
      return this.modalBackHandling[this.modalBackHandling.length - 1].id;
    }
  }

  navigateTo(screen: Screen): void {
    if (this._lastScreen != null) {
      this.backStack.push(this._lastScreen);
    }
    this.switchScreen(screen);
  }

  backStackEmpty(): boolean {
    return this.backStack.length === 0;
  }

  private popBackStack(): void {
    // NOTE(port): java.util.Stack.pop() throws EmptyStackException on an empty stack
    if (this.backStack.length === 0) throw new Error('java.util.EmptyStackException');
    this.backStack.pop();
  }

  /**
   * `fun onBackPressed(): Boolean` — invoked as `navigation.onBackPressed()`.
   * @deprecated Legacy code. Don't use it, please.
   */
  private onBackPressedImpl(): boolean {
    if (this.modalBackHandling.length > 0) {
      return this.modalBackHandling[this.modalBackHandling.length - 1].onBackPressed();
    }
    const specialHandling = this.onBackPressed.getOrDefault(this.currentScreen, () => false)();
    return specialHandling || this.back();
  }

  back(): boolean {
    if (this.backStack.length > 0) {
      this.switchScreen(this.backStack.pop() as Screen);
      return true;
    }
    return false;
  }

  private switchScreen(screen: Screen): void {
    this._currentScreen.value = screen;
    this._lastScreen = screen;
  }

  resetBackStack(): void {
    while (!this.backStackEmpty()) {
      this.popBackStack();
    }
    this._lastScreen = null;
  }
}

export namespace Navigation {
  /** @deprecated Legacy code. Don't use it, please. */
  export interface ModalBackHandler {
    readonly id: UUID;
    readonly onBackPressed: () => boolean;
  }

  /** @deprecated Legacy code. Don't use it, please. */
  export function ModalBackHandler(p: ModalBackHandler): ModalBackHandler {
    return p;
  }
}
