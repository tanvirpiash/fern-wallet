export type ReleasesEvent = ReleasesEvent.OnTryAgainClick;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ReleasesEvent {
  export interface OnTryAgainClick {
    readonly _tag: 'OnTryAgainClick';
  }

  export const OnTryAgainClick: OnTryAgainClick = { _tag: 'OnTryAgainClick' };
}
