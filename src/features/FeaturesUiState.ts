import type { ImmutableList } from '@ivy/kotlin/collections';

export interface FeaturesUiState {
  readonly featureItemViewStates: ImmutableList<FeatureItemViewState>;
}

export function FeaturesUiState(p: FeaturesUiState): FeaturesUiState {
  return p;
}

export type FeatureItemViewState =
  | FeatureItemViewState.FeatureToggleViewState
  | FeatureItemViewState.FeatureHeaderViewState;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace FeatureItemViewState {
  export interface FeatureToggleViewState {
    readonly _tag: 'FeatureToggleViewState';
    readonly key: string;
    readonly name: string;
    readonly enabled: boolean;
    readonly description: string | null;
  }

  export function FeatureToggleViewState(p: Omit<FeatureToggleViewState, '_tag'>): FeatureToggleViewState {
    return { _tag: 'FeatureToggleViewState', ...p };
  }

  export interface FeatureHeaderViewState {
    readonly _tag: 'FeatureHeaderViewState';
    readonly name: string;
  }

  export function FeatureHeaderViewState(p: Omit<FeatureHeaderViewState, '_tag'>): FeatureHeaderViewState {
    return { _tag: 'FeatureHeaderViewState', ...p };
  }
}
