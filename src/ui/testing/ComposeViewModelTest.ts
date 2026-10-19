/**
 * NOTE(port): the Kotlin helpers rely on Paparazzi (a JUnit rule providing an Android layout environment) and
 * Molecule (running `uiState()` in a headless composition). There is no React renderer among the project's
 * test dependencies (vitest only), and `uiState()` uses hooks, so a headless composition can't be created
 * here. The API shape is kept so tests can be ported once a renderer (e.g. react-test-renderer) is added.
 */
import type { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { TODO } from '@ivy/kotlin/Kotlin';

export class ComposeViewModelTest {
  // @get:Rule val paparazzi = Paparazzi()
}

/**
 * Runs a [ComposeViewModel] test simulation.
 * Compose runtime effects are executed [RecompositionMode.Immediate].
 * @param events pass the events that have occurred in your simulation
 * @param verify assert what's the expected state after all the events
 */
export function runTest<UiState, UiEvent>(
  self: ComposeViewModel<UiState, UiEvent>,
  events: readonly UiEvent[] = [],
  verify: (state: UiState) => void,
): void {
  // Kotlin: moleculeFlow(Immediate) { viewModel.uiState() }.test { events.onEach(viewModel::onEvent); verify(expectMostRecentItem()) }
  void self;
  void events;
  void verify;
  TODO('runTest needs a headless React renderer to run `uiState()` (Molecule equivalent)');
}
