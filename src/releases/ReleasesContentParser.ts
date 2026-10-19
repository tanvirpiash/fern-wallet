import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { isBlank } from '@ivy/kotlin/Kotlin';

export class ReleasesContentParser {
  static readonly Tag = Context.Service<ReleasesContentParser>('com.ivy.releases.ReleasesContentParser');
  static readonly layer: Layer.Layer<ReleasesContentParser> = injectable(
    ReleasesContentParser.Tag,
    () => [] as const,
    () => new ReleasesContentParser(),
  );

  toCommitsList(commits: string | null): ImmutableList<string> {
    if (commits == null || isBlank(commits)) return persistentListOf();
    const commitsList = commits.split('\n');

    return toImmutableList(
      commitsList.map((commit) =>
        // remove " -"
        commit.slice(2).trim(),
      ),
    );
  }

  // companion object
  private static readonly REDUNDANT_CHARS_COUNT = 10;

  toReleaseDate(date: string): string {
    // e.g. transforms original "2023-09-16T17:42:08Z" into "2023-09-16"
    // dropLast(n)
    return date.slice(0, Math.max(0, date.length - ReleasesContentParser.REDUNDANT_CHARS_COUNT));
  }
}
