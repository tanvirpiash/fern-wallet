import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { AttributionsProvider } from './AttributionsProvider';
import type { AttributionsEvent } from './AttributionsEvent';
import { AttributionsState } from './AttributionsState';

// @Stable
// @HiltViewModel
export class AttributionsViewModel extends ComposeViewModel<AttributionsState, AttributionsEvent> {
  static readonly make = viewModelFactory(
    () => [AttributionsProvider] as const,
    (attributionsProvider) => new AttributionsViewModel(attributionsProvider),
  );
  static readonly deps = viewModelDeps(() => [AttributionsProvider]);

  constructor(private readonly attributionsProvider: AttributionsProvider) {
    super();
  }

  /** @Composable */
  override uiState(): AttributionsState {
    return AttributionsState({ attributionItems: this.attributionsProvider.provideAttributions() });
  }

  override onEvent(_event: AttributionsEvent): void {}
}
