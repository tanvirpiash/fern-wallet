/**
 * androidx.compose.runtime equivalents.
 *
 * State is MobX-backed so ViewModel fields (`var x by mutableStateOf(…)`) are observable from
 * components wrapped in `composable()` (MobX `observer`), exactly like Compose snapshot state.
 *
 *   @Composable fun Foo(a: Int, content: @Composable () -> Unit)
 *      -> export const Foo = composable(function Foo({ a, children }: { a: number; children?: ReactNode }) { … })
 *
 *   ViewModel / class field:
 *   private var name by mutableStateOf("")       -> private readonly name = mutableStateOf('')   // read/write `.value`
 *
 *   Inside a composable:
 *   var x by remember { mutableStateOf(0) }      -> const x = remember(() => mutableStateOf(0))   // x.value
 *   val y = remember(key) { compute() }          -> const y = remember(() => compute(), [key])
 *   LaunchedEffect(key) { suspendWork() }        -> LaunchedEffect([key], () => Effect.gen(function* () { … }))
 *   DisposableEffect(key) { …; onDispose { } }   -> DisposableEffect([key], () => { …; return () => { … } })
 *   SideEffect { }                               -> SideEffect(() => { })
 *   val scope = rememberCoroutineScope()         -> const scope = rememberCoroutineScope()   // scope.launch(effect)
 *   val s by flow.collectAsState(initial)        -> const s = collectAsState(stream, initial)
 *   val d by derivedStateOf { … }                -> const d = remember(() => derivedStateOf(() => …))   // d.value
 *   val latest by rememberUpdatedState(v)        -> const latest = rememberUpdatedState(v)   // latest.value
 *   CompositionLocalProvider(LocalX provides v)  -> <CompositionLocalProvider values={[LocalX.provides(v)]}>…</…>
 *   LocalX.current                               -> LocalX.current
 */
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as Stream from 'effect/Stream';
import { action, computed, observable, type IObservableValue } from 'mobx';
import { observer } from 'mobx-react-lite';
import React, {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type Context as ReactContext,
  type ReactNode,
} from 'react';
import { appRuntime, reportExit } from '@ivy/di/AppRuntime';
import { CoroutineScope } from '@ivy/kotlin/coroutines';

// ---------------------------------------------------------------- composable

/** Marks a function component as `@Composable`: re-renders when observed state it reads changes. */
export function composable<P extends object>(component: (props: P) => ReactNode): ComponentType<P> {
  const c = observer(component as React.FunctionComponent<P>);
  return c as unknown as ComponentType<P>;
}

/**
 * Like `composable`, for composables that render *overlay roots* into their parent `Box` (every IvyModal-based modal,
 * bottom sheets, dialogs drawn in-tree). The parent Box always overlays such children full-size on top
 * (`zIndex`), instead of using them as its in-flow child.
 */
export function overlayComposable<P extends object>(
  component: (props: P) => ReactNode,
  zIndex = 1000,
): ComponentType<P> {
  const c = composable(component) as ComponentType<P> & { boxOverlay?: number };
  c.boxOverlay = zIndex;
  return c;
}

// ---------------------------------------------------------------- state

export interface State<T> {
  readonly value: T;
}

export interface MutableState<T> extends State<T> {
  value: T;
  /** destructuring helpers like `val (v, setV) = remember { mutableStateOf(x) }` */
  component1(): T;
  component2(): (v: T) => void;
}

class MutableStateImpl<T> implements MutableState<T> {
  private readonly box: IObservableValue<T>;
  private readonly setter: (v: T) => void;

  constructor(initial: T) {
    // `observable.box` with structural=false matches Compose's `structuralEqualityPolicy` closely enough:
    // Compose skips equal writes using `==`; MobX skips identical writes (Object.is).
    this.box = observable.box(initial, { deep: false });
    this.setter = action((v: T) => this.box.set(v));
  }

  get value(): T {
    return this.box.get();
  }

  set value(v: T) {
    this.setter(v);
  }

  component1(): T {
    return this.value;
  }

  component2(): (v: T) => void {
    return (v: T) => {
      this.value = v;
    };
  }
}

export function mutableStateOf<T>(value: T): MutableState<T> {
  return new MutableStateImpl(value);
}

export const mutableIntStateOf = mutableStateOf<number>;
export const mutableFloatStateOf = mutableStateOf<number>;
export const mutableDoubleStateOf = mutableStateOf<number>;
export const mutableLongStateOf = mutableStateOf<number>;

/** `mutableStateListOf()` — an observable array (mutate in place, like SnapshotStateList). */
export function mutableStateListOf<T>(...items: T[]): T[] {
  return observable.array(items, { deep: false });
}

/** `mutableStateMapOf()` */
export function mutableStateMapOf<K, V>(...pairs: [K, V][]): Map<K, V> {
  return observable.map(pairs, { deep: false });
}

export function derivedStateOf<T>(calculation: () => T): State<T> {
  const c = computed(calculation);
  return {
    get value() {
      return c.get();
    },
  };
}

// ---------------------------------------------------------------- remember

function depsChanged(prev: readonly unknown[] | undefined, next: readonly unknown[]): boolean {
  if (!prev || prev.length !== next.length) return true;
  for (let i = 0; i < next.length; i++) if (!Object.is(prev[i], next[i])) return true;
  return false;
}

/** `remember(keys) { calculation }` */
export function remember<T>(calculation: () => T, keys: readonly unknown[] = []): T {
  const ref = useRef<{ keys: readonly unknown[]; value: T } | null>(null);
  if (ref.current === null || depsChanged(ref.current.keys, keys)) {
    ref.current = { keys, value: calculation() };
  }
  return ref.current.value;
}

/** `rememberSaveable` — process death restoration isn't a thing in RN; behaves like `remember`. */
export const rememberSaveable = remember;

/** `rememberUpdatedState(value)` */
export function rememberUpdatedState<T>(value: T): State<T> {
  // Only read from callbacks/effects, so a ref that always holds the latest value is equivalent.
  const ref = useRef(value);
  ref.current = value;
  return remember(() => ({
    get value() {
      return ref.current;
    },
  }));
}

/** `key(k) { content }` -> React `key` on the element; provided for 1:1 structure. */
export function key(k: React.Key, content: () => ReactNode): ReactNode {
  return React.createElement(React.Fragment, { key: k }, content());
}

// ---------------------------------------------------------------- effects

/**
 * `LaunchedEffect(keys) { … }` — runs the effect on the app runtime when keys change; interrupts the
 * previous run and on leave.
 */
export function LaunchedEffect(keys: readonly unknown[], block: () => Effect.Effect<unknown, unknown, never>): void {
  const blockRef = useRef(block);
  blockRef.current = block;
  useEffect(() => {
    const fiber = appRuntime().runFork(Effect.suspend(() => blockRef.current()));
    fiber.addObserver((exit) => reportExit('LaunchedEffect', exit));
    return () => {
      appRuntime().runFork(Fiber.interrupt(fiber));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, keys);
}

/** `DisposableEffect(keys) { …; onDispose { } }` */
export function DisposableEffect(keys: readonly unknown[], effect: () => () => void): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(effect, keys);
}

/** `SideEffect { }` — runs after every successful composition. */
export function SideEffect(effect: () => void): void {
  useLayoutEffect(effect);
}

/** `rememberCoroutineScope()` — cancelled when the composable leaves. */
export function rememberCoroutineScope(): CoroutineScope {
  const scope = remember(() => new CoroutineScope('rememberCoroutineScope'));
  useEffect(() => () => scope.cancel(), [scope]);
  return scope;
}

/** `produceState(initialValue, keys) { value = … }` */
export function produceState<T>(
  initialValue: T,
  keys: readonly unknown[],
  producer: (state: MutableState<T>) => Effect.Effect<unknown, unknown, never>,
): State<T> {
  const state = remember(() => mutableStateOf(initialValue));
  LaunchedEffect(keys, () => producer(state));
  return state;
}

/**
 * `flow.collectAsState(initial)` -> `collectAsState(stream, initial)` (re-subscribes when `stream` identity changes).
 * Works with `Stream` (incl. `SubscriptionRef.changes`).
 */
export function collectAsState<T>(stream: Stream.Stream<T, unknown, never>, initial: T): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const fiber = appRuntime().runFork(Stream.runForEach(stream, (v) => Effect.sync(() => setValue(() => v))));
    fiber.addObserver((exit) => reportExit('collectAsState', exit));
    return () => {
      appRuntime().runFork(Fiber.interrupt(fiber));
    };
  }, [stream]);
  return value;
}

// ---------------------------------------------------------------- composition locals

export interface ProvidedValue<T> {
  readonly local: CompositionLocal<T>;
  readonly value: T;
}

export class CompositionLocal<T> {
  /** @internal */
  readonly context: ReactContext<T>;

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

  private readonly defaultFactory: () => T;

  /** `LocalX.current` — must be read during composition (render), like Compose. */
  get current(): T {
    const v = use(this.context);
    return v === undefined ? this.defaultFactory() : v;
  }

  provides(value: T): ProvidedValue<T> {
    return { local: this, value };
  }
}

export function compositionLocalOf<T>(defaultFactory: () => T): CompositionLocal<T> {
  return new CompositionLocal(defaultFactory);
}

export const staticCompositionLocalOf = compositionLocalOf;

export function CompositionLocalProvider({
  values,
  children,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  values: readonly ProvidedValue<any>[];
  children?: ReactNode;
}): ReactNode {
  return values.reduceRight<ReactNode>(
    (acc, pv) => React.createElement(pv.local.context.Provider, { value: pv.value }, acc),
    children,
  );
}

/** Marker for `@Stable` / `@Immutable` (no-op). */
export function Stable<T>(target: T): T {
  return target;
}
