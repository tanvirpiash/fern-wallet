export type FeaturesUiEvent = FeaturesUiEvent.ToggleFeature;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace FeaturesUiEvent {
  export interface ToggleFeature {
    readonly _tag: 'ToggleFeature';
    readonly key: string;
  }

  export function ToggleFeature(p: Omit<ToggleFeature, '_tag'>): ToggleFeature {
    return { _tag: 'ToggleFeature', ...p };
  }
}
