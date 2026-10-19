/**
 * androidx.lifecycle.ViewModel + ivy `ComposeViewModel` + `screenScopedViewModel()` / `hiltViewModel()`.
 *
 * ViewModels are created through Effect DI: each `@HiltViewModel` class declares a static `make` effect that
 * resolves its constructor dependencies (same pattern as `injectable`, but not a singleton):
 *
 *   @HiltViewModel class AccountsViewModel @Inject constructor(private val repo: AccountRepository, …)
 *   ->
 *   export class AccountsViewModel extends ComposeViewModel<AccountsState, AccountsEvent> {
 *     static readonly make = viewModelFactory(() => [AccountRepository, …] as const,
 *       (repo, …) => new AccountsViewModel(repo, …));
 *     constructor(private readonly repo: AccountRepository, …) { super(); }
 *   }
 *   val viewModel: AccountsViewModel = screenScopedViewModel()   ->   const viewModel = screenScopedViewModel(AccountsViewModel)
 *
 * Like the Kotlin app, instances live in one activity-wide store keyed by class (`ViewModelProvider[T::class]`);
 * NOTE(port): Kotlin's `NavigationRoot` cleared it around non-legacy screens; with Expo Router (user decision)
 * nothing clears it — every ViewModel lives as long as the app, like the Kotlin legacy screens' ones.
 */
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { Injectable } from '@ivy/di/Hilt';
import { CoroutineScope } from '@ivy/kotlin/coroutines';

export abstract class ViewModel {
  private scope: CoroutineScope | null = null;

  /** `viewModelScope` — cancelled in `clear()` */
  get viewModelScope(): CoroutineScope {
    if (!this.scope) this.scope = new CoroutineScope(this.constructor.name);
    return this.scope;
  }

  /** Override for cleanup (Kotlin `onCleared`). */
  protected onCleared(): void {}

  /** @internal */
  clear(): void {
    this.scope?.cancel();
    this.scope = null;
    this.onCleared();
  }
}

/** A simple base ViewModel utilizing Compose' reactivity (`uiState()` is called during composition). */
export abstract class ComposeViewModel<UiState, UiEvent> extends ViewModel {
  /** Called inside a `composable` render (may use LaunchedEffect / remember etc.). */
  abstract uiState(): UiState;

  /** Sends an event of an action that happened in the UI to be processed in the ViewModel. */
  abstract onEvent(event: UiEvent): void;
}

type InstanceOf<D> = D extends Injectable<infer T> ? T : never;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyInjectable = Injectable<any>;
type Instances<Deps extends readonly AnyInjectable[]> = { [K in keyof Deps]: InstanceOf<Deps[K]> };

/** Factory effect for a ViewModel's `@Inject constructor`. Dependencies come from the app runtime. */
export function viewModelFactory<T, const Deps extends readonly AnyInjectable[]>(
  deps: () => Deps,
  make: (...args: Instances<Deps>) => T,
): Effect.Effect<T> {
  return Effect.suspend(() =>
    Effect.gen(function* () {
      const out: unknown[] = [];
      for (const d of deps()) out.push(yield* d.Tag);
      return make(...(out as Instances<Deps>));
    }),
  ) as Effect.Effect<T>;
}

/** The layers a ViewModel needs; the app component merges these (Hilt's ViewModelComponent). */
export function viewModelDeps(deps: () => readonly AnyInjectable[]): () => Layer.Layer<unknown>[] {
  return () => deps().map((d) => d.layer as Layer.Layer<unknown>);
}

export interface ViewModelClass<T extends ViewModel> {
  readonly name: string;
  readonly make: Effect.Effect<T>;
}

export class ViewModelStore {
  private readonly map = new Map<ViewModelClass<ViewModel>, ViewModel>();

  get<T extends ViewModel>(cls: ViewModelClass<T>): T {
    let vm = this.map.get(cls as ViewModelClass<ViewModel>) as T | undefined;
    if (!vm) {
      vm = appRuntime().runSync(cls.make);
      this.map.set(cls as ViewModelClass<ViewModel>, vm);
    }
    return vm;
  }

  clear(): void {
    const vms = Array.from(this.map.values());
    this.map.clear();
    vms.forEach((vm) => vm.clear());
  }
}

/** The activity's `ViewModelStore` (`LocalViewModelStoreOwner.current.viewModelStore`). */
export const viewModelStore = new ViewModelStore();

/** `screenScopedViewModel<T>()` */
export function screenScopedViewModel<T extends ViewModel>(cls: ViewModelClass<T>): T {
  return viewModelStore.get(cls);
}

/** `hiltViewModel<T>()` — same activity-wide store. */
export const hiltViewModel = screenScopedViewModel;
