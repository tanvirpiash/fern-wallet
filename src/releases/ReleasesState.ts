import type { ImmutableList } from '@ivy/kotlin/collections';
import type { ReleaseInfo } from './ReleaseInfo';

export type ReleasesState = ReleasesState.Success | ReleasesState.Loading | ReleasesState.Error;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ReleasesState {
  export interface Success {
    readonly _tag: 'Success';
    readonly releasesInfo: ImmutableList<ReleaseInfo>;
  }

  export function Success(p: Omit<Success, '_tag'>): Success {
    return { _tag: 'Success', ...p };
  }

  export interface Loading {
    readonly _tag: 'Loading';
    readonly loadingMessage: string;
  }

  export function Loading(p: Omit<Loading, '_tag'>): Loading {
    return { _tag: 'Loading', ...p };
  }

  export interface Error {
    readonly _tag: 'Error';
    readonly errorMessage: string;
  }

  export function Error(p: Omit<Error, '_tag'>): Error {
    return { _tag: 'Error', ...p };
  }
}
