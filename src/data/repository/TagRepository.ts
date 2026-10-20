import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import * as tags from '@ivy/features/tags/logic/tags';
import type { Tag, TagId } from '../model/Tag';
import { toDomainTag } from './tableModels';

/**
 * @Singleton
 *
 * NOTE(port): domain pass D2a — thin adapter over `@ivy/features/tags/logic/tags` (where the `TagMapper` rules
 * live) with the methods the legacy Acts/Logic still call; goes with D2b/D3. No in-memory cache any more.
 */
export class TagRepository {
  static readonly Tag = Context.Service<TagRepository>('com.ivy.data.repository.TagRepository');
  static readonly layer: Layer.Layer<TagRepository> = injectable(
    TagRepository.Tag,
    () => [] as const,
    () => new TagRepository(),
  );

  findByIds(ids: readonly TagId[]): Effect.Effect<Tag[]> {
    return Effect.promise(async () => (await tags.findTagsByIds(ids.map((it) => it.value))).map(toDomainTag));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.promise(() => tags.deleteAllTags());
  }
}
