export type ContributorsEvent = ContributorsEvent.TryAgainButtonClicked;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ContributorsEvent {
  export interface TryAgainButtonClicked {
    readonly _tag: 'TryAgainButtonClicked';
  }

  export const TryAgainButtonClicked: TryAgainButtonClicked = { _tag: 'TryAgainButtonClicked' };
}
