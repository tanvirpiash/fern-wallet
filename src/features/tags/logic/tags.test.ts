/**
 * Characterization of the tag functions (domain pass D2a: Kotlin `TagRepository` / `TagMapper`) on realistic data
 * sets.
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared them with the old repository / mapper
 * (real app runtime; `findAll` with the order of the repository cache, i.e. its 2nd+ read) — all equal; the
 * snapshots were recorded from the unchanged new functions right after. The "adapter" tests check the thin
 * `TagRepository` adapter the legacy Acts still use.
 */
import * as Effect from 'effect/Effect';
import { Instant } from '@js-joda/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, seed, TAGGED, tag } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { TagId } from '@ivy/data/model/Tag';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { toDomainTag } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/tags';
import {
  allTagIdsByAssociatedId,
  associateTag,
  deleteAllTags,
  deleteTag,
  findAllTags,
  findTag,
  findTagsByIds,
  findTagsByText,
  findTagsOf,
  findTagsOfMany,
  newTag,
  removeTagAssociation,
  saveTag,
  toValidTag,
  type Tag,
} from './tags';

// the adapter isn't in the app layer any more (no new code calls it): built from its own layer
const old = <A>(f: (repository: TagRepository) => Effect.Effect<A>): Promise<A> =>
  runLegacy(Effect.provide(TagRepository.Tag.use(f), TagRepository.layer));

const line = (t: Tag) => `${t.id} ${JSON.stringify(t.name)} icon=${t.icon ?? '-'} created=${t.dateTime.toString()}`;
const lines = (list: readonly Tag[]) => list.map(line);

describe('tags (TagRepository / TagMapper)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());
  afterEach(() => resetClock());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('reads (golden): findAll, findById, findByIds, findByText, by associated id', async () => {
      const ids = [...set.tags.map((it) => it.id), 'missing', 'work'];
      const associated = ['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'notATransaction', 'missing'];
      const reads: Record<string, unknown> = { findAll: lines(await findAllTags()) };
      for (const id of ids) {
        const found = await findTag(id);
        reads[`findById ${id}`] = found != null ? line(found) : null;
      }
      reads['findByIds'] = lines(await findTagsByIds(ids));
      for (const text of ['', 'o', 'work', 'zzz']) reads[`findByText ${text}`] = lines(await findTagsByText(text));
      for (const id of associated) reads[`findByAssociatedId ${id}`] = lines(await findTagsOf(id));
      reads['findByAssociatedId(ids)'] = Object.fromEntries(
        Array.from(await findTagsOfMany(associated), ([id, list]) => [id, lines(list)]),
      );
      reads['findByAllTagsForAssociations'] = Object.fromEntries(await allTagIdsByAssociatedId());
      expect(reads).toMatchSnapshot();
    });

    it('writes: save, associate, remove the association, delete with associations', async () => {
      const now = Instant.parse('2024-02-02T02:02:02.002Z');
      for (const it of await findAllTags()) {
        const copy = { ...it, id: `${it.id}-copy`, lastSyncedTime: now, isDeleted: true };
        await saveTag(copy);
        expect(await table.findById(copy.id)).toEqual({ ...copy, lastSyncedTime: Instant.EPOCH, isDeleted: false });

        await associateTag('assoc', copy.id);
        expect(await table.findAssociationById(copy.id)).toEqual({
          tagId: copy.id,
          associatedId: 'assoc',
          lastSyncedTime: Instant.EPOCH,
          isDeleted: false,
        });
        await removeTagAssociation('assoc', copy.id);
        expect(await table.findAssociationById(copy.id)).toBeNull();

        await associateTag('assoc', copy.id);
        await deleteTag(copy.id);
        expect([await table.findById(copy.id), await table.findAssociationById(copy.id)]).toEqual([null, null]);
      }
    });

    it('adapter: TagRepository.findByIds', async () => {
      const ids = [...set.tags.map((it) => it.id), 'missing', 'work'];
      expect(await old((r) => r.findByIds(ids.map(TagId)))).toEqual((await findTagsByIds(ids)).map(toDomainTag));
    });
  });

  it('deleteAll (and its adapter): every association, then every tag', async () => {
    await seed(TAGGED);
    await old((r) => r.deleteAll());
    expect([await table.findAll(), await table.findAllAssociations()]).toEqual([[], []]);
    await seed(TAGGED);
    await deleteAllTags();
    expect([await table.findAll(), await table.findAllAssociations()]).toEqual([[], []]);
  });

  describe('characterization', () => {
    it('tagged: valid tags newest first (same second: table order)', async () => {
      await seed(TAGGED);
      expect((await findAllTags()).map(line)).toMatchInlineSnapshot(`
        [
          "newest "newest" icon=- created=2023-01-01T00:00:00Z",
          "home "home" icon=house created=2021-06-01T00:00:00Z",
          "work "work" icon=- created=2020-01-01T10:00:00.100Z",
          "sameSecond "trip" icon=- created=2020-01-01T10:00:00.900Z",
          "deleted "old" icon=- created=2019-01-01T00:00:00Z",
        ]
      `);
      expect((await findTagsByIds(['newest', 'blank', 'nope', 'home'])).map((it) => it.id)).toEqual(['newest', 'home']);
      expect(await findTag('blank')).toBeNull();
      expect(await findTag('deleted')).toMatchObject({ name: 'old', isDeleted: true });
    });

    it('toValidTag is pure', () => {
      expect(toValidTag(tag('x', { name: '  Trip ', icon: ' Plane ' }))).toMatchObject({ name: 'Trip', icon: 'plane' });
      expect(toValidTag(tag('x', { name: '  ' }))).toBeNull();
      expect(toValidTag(tag('x', { isDeleted: true }))).not.toBeNull();
    });

    it('newTag (Kotlin TagMapper.createNewTag: transparent, no icon, created now)', () => {
      setClock({ now: () => Instant.parse('2024-01-01T00:00:00Z') });
      expect(newTag('x', 'id')).toEqual({
        ...tag('id', { name: 'x', color: 0 }),
        dateTime: Instant.parse('2024-01-01T00:00:00Z'),
        lastSyncedTime: Instant.EPOCH,
      });
    });
  });
});
