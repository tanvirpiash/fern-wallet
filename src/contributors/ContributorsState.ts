import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Contributor } from './Contributor';
import type { ProjectRepositoryInfo } from './ProjectRepositoryInfo';

export interface ContributorsState {
  readonly projectResponse: ProjectResponse;
  readonly contributorsResponse: ContributorsResponse;
}

export function ContributorsState(p: ContributorsState): ContributorsState {
  return p;
}

export type ProjectResponse = ProjectResponse.Loading | ProjectResponse.Success | ProjectResponse.Error;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ProjectResponse {
  export interface Loading {
    readonly _tag: 'Loading';
  }

  export const Loading: Loading = { _tag: 'Loading' };

  export interface Success {
    readonly _tag: 'Success';
    readonly projectInfo: ProjectRepositoryInfo;
  }

  export function Success(p: Omit<Success, '_tag'>): Success {
    return { _tag: 'Success', ...p };
  }

  export interface Error {
    readonly _tag: 'Error';
  }

  export const Error: Error = { _tag: 'Error' };
}

export type ContributorsResponse =
  | ContributorsResponse.Loading
  | ContributorsResponse.Success
  | ContributorsResponse.Error;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ContributorsResponse {
  export interface Loading {
    readonly _tag: 'Loading';
  }

  export const Loading: Loading = { _tag: 'Loading' };

  export interface Success {
    readonly _tag: 'Success';
    readonly contributors: ImmutableList<Contributor>;
  }

  export function Success(p: Omit<Success, '_tag'>): Success {
    return { _tag: 'Success', ...p };
  }

  export interface Error {
    readonly _tag: 'Error';
    readonly errorMessage: string;
  }

  export function Error(p: Omit<Error, '_tag'>): Error {
    return { _tag: 'Error', ...p };
  }
}
