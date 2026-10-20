/**
 * Equivalence (domain pass D2a) of the tag functions with the old `TagRepository` / `TagMapper` (real app runtime,
 * realistic data sets), plus a characterization of the new functions (inline snapshots recorded after old and new
 * matched).
 */
import { Instant } from '@js-joda/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, seed, TAGGED, tag } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AssociationId } from '@ivy/data/model/primitive/AssociationId';
import { TagId } from '@ivy/data/model/Tag';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TagMapper } from '@ivy/data/repository/mapper/TagMapper';
import { fromDomainTag, toDomainTag } from '@ivy/data/repository/tableModels';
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
  type Tag,
} from './tags';

const old = <A>(f: (repository: TagRepository) => import('effect/Effect').Effect<A>): Promise<A> =>
  runLegacy(TagRepository.Tag.use(f));

const domainMap = (map: ReadonlyMap<string, readonly Tag[]>) =>
  new Map(Array.from(map, ([id, tags]) => [AssociationId(id), tags.map(toDomainTag)]));

const line = (t: Tag) => `${t.id} ${JSON.stringify(t.name)} icon=${t.icon ?? '-'} created=${t.dateTime.toString()}`;

describe('tags ≡ TagRepository / TagMapper', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());
  afterEach(() => resetClock());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('findAll ≡ the memoized (cached) order, newest first', async () => {
      await old((r) => r.findAll()); // the first read returns the table order and fills the cache
      expect((await findAllTags()).map(toDomainTag)).toEqual(await old((r) => r.findAll()));
    });

    it('findById / findByIds / findByText', async () => {
      const ids = [...set.tags.map((it) => it.id), 'missing', 'work'];
      for (const id of ids) {
        const actual = await findTag(id);
        expect(actual != null ? toDomainTag(actual) : null).toEqual(await old((r) => r.findById(TagId(id))));
      }
      expect((await findTagsByIds(ids)).map(toDomainTag)).toEqual(await old((r) => r.findByIds(ids.map(TagId))));
      for (const text of ['', 'o', 'work', 'zzz']) {
        expect((await findTagsByText(text)).map(toDomainTag)).toEqual(await old((r) => r.findByText(text)));
      }
    });

    it('findByAssociatedId (one and many) / findByAllTagsForAssociations', async () => {
      const ids = ['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'notATransaction', 'missing'];
      for (const id of ids) {
        expect((await findTagsOf(id)).map(toDomainTag)).toEqual(
          await old((r) => r.findByAssociatedId(AssociationId(id))),
        );
      }
      expect(domainMap(await findTagsOfMany(ids))).toEqual(
        await old((r) => r.findByAssociatedId(ids.map(AssociationId))),
      );
      const all = await old((r) => r.findByAllTagsForAssociations());
      expect(await allTagIdsByAssociatedId()).toEqual(
        new Map(Array.from(all, ([id, list]) => [id.value, list.map((it) => it.id.value)])),
      );
    });

    it('save / associate / remove / delete write the same rows', async () => {
      const now = Instant.parse('2024-02-02T02:02:02.002Z');
      setClock({ now: () => now });
      const created = newTag('fresh', 'fresh-id');
      await old((r) =>
        r.save(TagMapper.prototype.createNewTag(TagId('fresh-id'), NotBlankTrimmedString.unsafe('fresh'))),
      );
      const oldCreated = await table.findById('fresh-id');
      expect({ ...oldCreated, dateTime: now }).toEqual(created);
      await table.deleteById('fresh-id');
      await saveTag(created);
      expect(await table.findById('fresh-id')).toEqual({ ...oldCreated, dateTime: now });

      for (const it of await findAllTags()) {
        const copy = { ...it, id: `${it.id}-copy`, lastSyncedTime: now, isDeleted: true };
        await old((r) => r.save(toDomainTag(copy)));
        const oldRow = await table.findById(copy.id);
        await table.deleteById(copy.id);
        await saveTag(copy);
        expect(await table.findById(copy.id)).toEqual(oldRow);

        await old((r) => r.associateTagToEntity(AssociationId('assoc'), TagId(copy.id)));
        const oldLink = await table.findAssociationById(copy.id);
        await table.deleteAssociation(copy.id, 'assoc');
        await associateTag('assoc', copy.id);
        expect(await table.findAssociationById(copy.id)).toEqual(oldLink);

        await old((r) => r.removeTagAssociation(AssociationId('assoc'), TagId(copy.id)));
        expect(await table.findAssociationById(copy.id)).toBeNull();
        await associateTag('assoc', copy.id);
        await removeTagAssociation('assoc', copy.id);
        expect(await table.findAssociationById(copy.id)).toBeNull();

        await associateTag('assoc', copy.id);
        await old((r) => r.deleteById(TagId(copy.id)));
        expect([await table.findById(copy.id), await table.findAssociationById(copy.id)]).toEqual([null, null]);
        await saveTag(copy);
        await associateTag('assoc', copy.id);
        await deleteTag(copy.id);
        expect([await table.findById(copy.id), await table.findAssociationById(copy.id)]).toEqual([null, null]);
      }
    });

    it('fromDomainTag ≡ TagMapper.toEntity', async () => {
      const mapper = new TagMapper();
      for (const it of await old((r) => r.findAll())) {
        expect(fromDomainTag(it)).toEqual(mapper.toEntity(it));
      }
    });
  });

  it('deleteAll ≡ TagRepository.deleteAll', async () => {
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

    it('newTag', () => {
      setClock({ now: () => Instant.parse('2024-01-01T00:00:00Z') });
      expect(newTag('x', 'id')).toEqual({
        ...tag('id', { name: 'x', color: 0 }),
        dateTime: Instant.parse('2024-01-01T00:00:00Z'),
        lastSyncedTime: Instant.EPOCH,
      });
    });
  });
});
