import type { ImmutableList } from '@ivy/kotlin/collections';

export interface ReleaseInfo {
  readonly releaseName: string;
  readonly releaseUrl: string;
  readonly releaseDate: string;
  readonly releaseCommits: ImmutableList<string>;
}

export function ReleaseInfo(p: ReleaseInfo): ReleaseInfo {
  return p;
}
