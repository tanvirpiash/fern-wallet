import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Stream from 'effect/Stream';
import { Context } from '@ivy/android/content/Context';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import type { BoolFeature } from '@ivy/domain/features/BoolFeature';
import type { FeatureGroup } from '@ivy/domain/features/FeatureGroup';
import { Features } from '@ivy/domain/features/Features';
import { associateBy, compareValues, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import type { FeaturesUiEvent } from './FeaturesUiEvent';
import { FeatureItemViewState, FeaturesUiState } from './FeaturesUiState';

// @Stable
// @SuppressLint("StaticFieldLeak")
// @HiltViewModel
export class FeaturesViewModel extends ComposeViewModel<FeaturesUiState, FeaturesUiEvent> {
  static readonly make = viewModelFactory(
    () => [Features, Context] as const,
    (features, context) => new FeaturesViewModel(features, context),
  );
  static readonly deps = viewModelDeps(() => [Features, Context]);

  constructor(
    private readonly features: Features,
    // @ApplicationContext
    private readonly context: Context,
  ) {
    super();
  }

  /** @Composable */
  override uiState(): FeaturesUiState {
    return FeaturesUiState({
      featureItemViewStates: this.getFeatures(),
    });
  }

  /**
   * @SuppressLint("BuildListAdds")
   * @Composable — a hook (calls `BoolFeature.asEnabledState()` for every feature).
   */
  getFeatures(): ImmutableList<FeatureItemViewState> {
    const list: FeatureItemViewState[] = [];
    // .associateBy { it.group }.toSortedMap(compareBy { it?.name })
    // NOTE(port): `toSortedMap(compareBy { it?.name })` -> entries sorted by the group name (nulls first, like
    // `compareBy`); FeatureGroup values are their names.
    const groups: Map<FeatureGroup | null, BoolFeature> = new Map(
      Array.from(associateBy(this.features.allFeatures, (it) => it.group).entries()).sort((a, b) =>
        compareValues(a[0], b[0]),
      ),
    );

    groups.forEach((_value, groupKey) => {
      list.push(
        FeatureItemViewState.FeatureHeaderViewState({
          name: groupKey ?? 'Undefined',
        }),
      );
      const featuresByGroup: FeatureItemViewState[] = this.features.allFeatures
        .filter((it) => it.group === groupKey) // it.group?.name == group.key?.name
        .map((it) =>
          FeatureItemViewState.FeatureToggleViewState({
            key: it.key,
            name: it.name ?? it.key,
            description: it.description,
            enabled: it.asEnabledState(),
          }),
        );
      list.push(...featuresByGroup);
    });
    return toImmutableList(list);
  }

  override onEvent(event: FeaturesUiEvent): void {
    switch (event._tag) {
      case 'ToggleFeature':
        this.toggleFeature(event);
        break;
    }
  }

  private toggleFeature(event: FeaturesUiEvent.ToggleFeature): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const feature = this.features.allFeatures.find((feature) => feature.key === event.key) ?? null;
        const enabled =
          (feature != null ? Option.getOrNull(yield* Stream.runHead(feature.enabledFlow(this.context))) : null) ??
          false;
        if (feature != null) yield* feature.set(this.context, !enabled);
      }),
    );
  }
}
