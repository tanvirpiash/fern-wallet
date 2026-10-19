/**
 * NOTE(port): Kotlin runs `uiState()` in a headless Molecule composition (`RecompositionMode.Immediate`) and
 * reads the emitted states with Turbine. Here `uiState()` is a hook, so `runTest` renders it inside a tiny headless
 * `composable` component with **react-test-renderer**; every render records the produced state (the Molecule
 * flow), the last one is `expectMostRecentItem()`. Rendering, `LaunchedEffect`s and every event are wrapped in
 * `await act(async …)`, which flushes React effects, MobX-triggered re-renders and pending Effect fibers /
 * promises (one macrotask hop per step) — the equivalent of `Dispatchers.Unconfined` + `runTest`.
 * Differences vs. Kotlin:
 * - async: `runTest` returns a `Promise` (await it in the test);
 * - `verify` gets the state as a parameter instead of a receiver (`UiState.() -> Unit` → `(state) => void`);
 * - `events` is optional through an overload: `runTest(vm, verify)` / `runTest(vm, events, verify)`;
 * - `LaunchedEffect` / `viewModelScope` run on the app runtime: if none is initialized, an empty one
 *   (`Layer.empty`) is created, since test ViewModels are constructed directly with their (fake) dependencies.
 * Paparazzi is dropped (PORTING §9), so `ComposeViewModelTest` is an empty base kept for structure.
 */
import * as Layer from 'effect/Layer';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { composable } from '@ivy/compose/runtime';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import type { ComposeViewModel } from '@ivy/ui/ComposeViewModel';

export class ComposeViewModelTest {
  // @get:Rule val paparazzi = Paparazzi()
}

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

/** Lets pending fibers / promises / timers(0) started by effects and events run before `act` returns. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Runs a [ComposeViewModel] test simulation.
 * Compose runtime effects are executed [RecompositionMode.Immediate].
 * @param events pass the events that have occurred in your simulation
 * @param verify assert what's the expected state after all the events
 */
export function runTest<UiState, UiEvent>(
  self: ComposeViewModel<UiState, UiEvent>,
  verify: (state: UiState) => void,
): Promise<void>;
export function runTest<UiState, UiEvent>(
  self: ComposeViewModel<UiState, UiEvent>,
  events: readonly UiEvent[],
  verify: (state: UiState) => void,
): Promise<void>;
export async function runTest<UiState, UiEvent>(
  self: ComposeViewModel<UiState, UiEvent>,
  eventsOrVerify: readonly UiEvent[] | ((state: UiState) => void),
  maybeVerify?: (state: UiState) => void,
): Promise<void> {
  const events: readonly UiEvent[] = typeof eventsOrVerify === 'function' ? [] : eventsOrVerify;
  const verify = (typeof eventsOrVerify === 'function' ? eventsOrVerify : maybeVerify) as (state: UiState) => void;

  const prevActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  if (!isAppRuntimeReady()) await initAppRuntime(Layer.empty as Layer.Layer<unknown>);

  // moleculeFlow(mode = RecompositionMode.Immediate) { viewModel.uiState() }
  const items: UiState[] = [];
  const Molecule = composable(function Molecule(): null {
    items.push(self.uiState());
    return null;
  });

  let renderer: ReactTestRenderer | null = null;
  try {
    await act(async () => {
      renderer = create(createElement(Molecule));
      await settle();
    });
    // .test { events.onEach(viewModel::onEvent); verify(expectMostRecentItem()); cancel() }
    for (const event of events) {
      await act(async () => {
        self.onEvent(event);
        await settle();
      });
    }
    if (items.length === 0) throw new Error('runTest: no state was emitted by uiState()');
    verify(items[items.length - 1]);
  } finally {
    const r = renderer as ReactTestRenderer | null;
    if (r != null) {
      await act(async () => {
        r.unmount();
      });
    }
    globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnvironment;
  }
}
