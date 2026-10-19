/**
 * Hilt / Dagger -> Effect `Context.Service` keys + `Layer`s.
 *
 * Every injectable `X` exposes `X.Tag` (the service key) and `X.layer` (how to build it, already providing
 * its own dependencies). Typing `layer` as `Layer.Layer<X>` (no requirements) makes the compiler verify the
 * dependency graph, like Dagger does at build time. Layers are memoized per runtime, so every service is a
 * singleton within the app (Hilt-unscoped classes in this codebase are stateless, so that's equivalent).
 *
 * ── Class with @Inject constructor ──────────────────────────────────────────────────────────────
 *   class AccountRepository @Inject constructor(
 *       private val mapper: AccountMapper,
 *       private val accountDao: AccountDao,
 *   )
 * ->
 *   export class AccountRepository {
 *     static readonly Tag = Context.Service<AccountRepository>('AccountRepository');
 *     static readonly layer: Layer.Layer<AccountRepository> = injectable(AccountRepository.Tag,
 *       () => [AccountMapper, AccountDao],
 *       (mapper, accountDao) => new AccountRepository(mapper, accountDao));
 *
 *     constructor(
 *       private readonly mapper: AccountMapper,
 *       private readonly accountDao: AccountDao,
 *     ) {}
 *   }
 *
 * ── Interface (+ @Binds / @Provides in a Hilt module) ───────────────────────────────────────────
 *   export interface TimeProvider { … }
 *   export const TimeProvider = binding<TimeProvider>('TimeProvider', () => BaseHiltBindings.bindTimezoneProvider);
 *
 *   // BaseHiltBindings.ts  (@Binds fun bindTimezoneProvider(impl: DeviceTimeProvider): TimeProvider)
 *   export const BaseHiltBindings = {
 *     bindTimezoneProvider: binds(TimeProvider, DeviceTimeProvider),
 *   };
 *   // RoomDbModule.ts  (@Provides fun provideAccountDao(db: IvyRoomDatabase): AccountDao = db.accountDao)
 *   export const RoomDbModule = {
 *     provideAccountDao: provides(AccountDao, () => [IvyRoomDatabase], (db) => db.accountDao),
 *   };
 *
 * ── Using a dependency ──────────────────────────────────────────────────────────────────────────
 *   Constructor-injected (preferred, 1:1 with Kotlin): `this.accountDao.findAll()`.
 *   Inside an Effect without an instance: `const repo = yield* AccountRepository.Tag;`
 */
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';

export { Context, Effect, Layer };

/** Anything injectable: has a service key and a self-contained layer. */
export interface Injectable<T> {
  readonly Tag: Context.Service<T, T>;
  readonly layer: Layer.Layer<T>;
}

type InstanceOf<D> = D extends Injectable<infer T> ? T : never;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyInjectable = Injectable<any>;
type Instances<Deps extends readonly AnyInjectable[]> = { [K in keyof Deps]: InstanceOf<Deps[K]> };

function depsLayer(deps: readonly AnyInjectable[]): Layer.Layer<unknown> {
  if (deps.length === 0) return Layer.empty as Layer.Layer<unknown>;
  const [first, ...rest] = deps.map((d, i) => {
    if (d == null || d.layer == null) {
      throw new Error(
        `[Hilt] dependency #${i} is undefined — probably a circular import. Keep deps in a thunk: () => [A, B].`,
      );
    }
    return d.layer;
  });
  return rest.length === 0 ? first : Layer.mergeAll(first, ...rest);
}

function resolveAll(deps: readonly AnyInjectable[]): Effect.Effect<unknown[], never, unknown> {
  return Effect.gen(function* () {
    const out: unknown[] = [];
    for (const d of deps) out.push(yield* d.Tag);
    return out;
  });
}

/**
 * Layer for a class with an `@Inject constructor`. `deps` is a thunk (resolved lazily) listing the
 * injectables in constructor order; `make` receives their instances.
 */
export function injectable<T, const Deps extends readonly AnyInjectable[]>(
  tag: Context.Service<T, T>,
  deps: () => Deps,
  make: (...args: Instances<Deps>) => T,
): Layer.Layer<T> {
  return Layer.suspend(() => {
    const ds = deps();
    return Layer.effect(
      tag,
      Effect.map(resolveAll(ds), (args) => make(...(args as Instances<Deps>))),
    ).pipe(Layer.provide(depsLayer(ds))) as Layer.Layer<T>;
  });
}

/** `@Provides fun provideX(a: A, b: B): X = …` */
export function provides<T, const Deps extends readonly AnyInjectable[]>(
  target: { readonly Tag: Context.Service<T, T> },
  deps: () => Deps,
  make: (...args: Instances<Deps>) => T,
): Layer.Layer<T> {
  return injectable(target.Tag, deps, make);
}

/** `@Provides` whose body is suspending / effectful. */
export function providesEffect<T, const Deps extends readonly AnyInjectable[]>(
  target: { readonly Tag: Context.Service<T, T> },
  deps: () => Deps,
  make: (...args: Instances<Deps>) => Effect.Effect<T>,
): Layer.Layer<T> {
  return Layer.suspend(() => {
    const ds = deps();
    return Layer.effect(
      target.Tag,
      Effect.flatMap(resolveAll(ds), (args) => make(...(args as Instances<Deps>))),
    ).pipe(Layer.provide(depsLayer(ds))) as Layer.Layer<T>;
  });
}

/** `@Binds fun bind(impl: Impl): Interface` */
export function binds<T, I extends T>(
  target: { readonly Tag: Context.Service<T, T> },
  impl: Injectable<I>,
): Layer.Layer<T> {
  return Layer.suspend(
    () =>
      Layer.effect(
        target.Tag,
        Effect.map(Effect.service(impl.Tag), (i) => i as T),
      ).pipe(Layer.provide(impl.layer)) as Layer.Layer<T>,
  );
}

/**
 * Service key for a Kotlin interface. `layer` points (lazily) at the Hilt module binding that provides it.
 * Use the fully-qualified Kotlin name as `key` to keep keys unique.
 */
export function binding<T>(key: string, layer: () => Layer.Layer<T>): Injectable<T> {
  return {
    Tag: Context.Service<T>(key),
    layer: Layer.suspend(layer),
  };
}

/** A value provided from outside the graph (e.g. the Android `Context`). */
export function valueInjectable<T>(key: string, value: () => T): Injectable<T> {
  const Tag = Context.Service<T>(key);
  return { Tag, layer: Layer.sync(Tag, value) };
}

/** Merge many injectables' layers into one (e.g. the app component). */
export function component(...items: AnyInjectable[]): Layer.Layer<unknown> {
  return depsLayer(items);
}

/**
 * A Hilt `@Module`: each provider is built once (lazily) and then always returns the *same* Layer object.
 * Layer identity matters — Effect memoizes layers by reference, which is what makes them singletons.
 *
 *   @Module object RoomDbModule { @Provides fun provideAccountDao(db: IvyRoomDatabase): AccountDao = db.accountDao }
 *   -> export const RoomDbModule = hiltModule({
 *        provideAccountDao: () => provides(AccountDao, () => [IvyRoomDatabase] as const, (db) => db.accountDao),
 *      });
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function hiltModule<T extends Record<string, () => Layer.Layer<any>>>(
  defs: T,
): { readonly [K in keyof T]: ReturnType<T[K]> } {
  const out = {} as { [K in keyof T]: ReturnType<T[K]> };
  for (const key of Object.keys(defs) as (keyof T)[]) {
    let cached: ReturnType<T[typeof key]> | undefined;
    Object.defineProperty(out, key, {
      enumerable: true,
      get() {
        if (cached === undefined) cached = defs[key]() as ReturnType<T[typeof key]>;
        return cached;
      },
    });
  }
  return out;
}
