import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryFirst } from '@fern/core/db/database';
import * as tags from './tags';
import type { Tag, TagAssociation } from './tags';

const at = (ms: number) => Instant.ofEpochMilli(ms);

const tag = (overrides: Partial<Tag> = {}): Tag => ({
  id: 't1',
  name: 'work',
  description: null,
  color: 1,
  icon: null,
  orderNum: 0,
  dateTime: at(5_000),
  isDeleted: false,
  lastSyncedTime: at(6_000),
  ...overrides,
});

const link = (tagId: string, associatedId: string, overrides: Partial<TagAssociation> = {}): TagAssociation => ({
  tagId,
  associatedId,
  lastSyncedTime: at(7_000),
  isDeleted: false,
  ...overrides,
});

const ids = (list: readonly Tag[]) => list.map((it) => it.id);

describe('tags data', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a tag (Instant columns, nulls kept)', async () => {
    const t = tag({ description: 'd', icon: 'i', isDeleted: true });
    await tags.save(t);
    expect(await tags.findById('t1')).toEqual(t);
    expect(await queryFirst('SELECT dateTime, lastSyncedTime, isDeleted FROM tags')).toEqual({
      dateTime: 5_000,
      lastSyncedTime: 6_000,
      isDeleted: 1,
    });
    await tags.save(tag());
    expect(await tags.findById('t1')).toEqual(tag());
    expect(await tags.findById('x')).toBeNull();
  });

  it('findAll orders by orderNum; findByIds; findByText matches a substring', async () => {
    await tags.saveMany([
      tag({ id: 'a', name: 'groceries', orderNum: 2 }),
      tag({ id: 'b', name: 'Travel', orderNum: 1 }),
      tag({ id: 'c', name: 'gross', orderNum: 3 }),
    ]);
    expect(ids(await tags.findAll())).toEqual(['b', 'a', 'c']);
    expect(ids(await tags.findByIds(['a', 'c'])).sort()).toEqual(['a', 'c']);
    expect(await tags.findByIds([])).toEqual([]);
    expect(ids(await tags.findByText('gro')).sort()).toEqual(['a', 'c']);
    expect(ids(await tags.findByText('travel'))).toEqual(['b']);
  });

  it('saveMany replaces existing tags', async () => {
    await tags.saveMany([tag({ id: 'a', name: 'one' })]);
    await tags.saveMany([tag({ id: 'a', name: 'two' })]);
    expect((await tags.findAll()).map((it) => it.name)).toEqual(['two']);
  });

  it('finds tags by associated ids', async () => {
    await tags.saveMany([tag({ id: 'a' }), tag({ id: 'b' }), tag({ id: 'c' })]);
    await tags.saveAssociations([link('a', 'tx1'), link('b', 'tx1'), link('c', 'tx2'), link('a', 'tx3')]);
    const map = await tags.findTagsByAssociatedIds(['tx1', 'tx2']);
    expect([...map.keys()]).toEqual(['tx1', 'tx2']);
    expect(ids(map.get('tx1') ?? []).sort()).toEqual(['a', 'b']);
    expect(ids(map.get('tx2') ?? [])).toEqual(['c']);
    expect(ids(await tags.findTagsByAssociatedId('tx3'))).toEqual(['a']);
    expect(await tags.findTagsByAssociatedId('none')).toEqual([]);
  });

  it('association reads', async () => {
    await tags.saveAssociation(link('a', 'tx1', { isDeleted: true }));
    await tags.saveAssociations([link('a', 'tx2'), link('b', 'tx3')]);
    expect(await tags.findAllAssociations()).toHaveLength(3);
    expect(await tags.findAssociationById('b')).toEqual(link('b', 'tx3'));
    expect(await tags.findAssociationByAssociatedId('tx1')).toEqual(link('a', 'tx1', { isDeleted: true }));
    expect(await tags.findAssociationById('zzz')).toBeNull();
    const byTag = await tags.findByAllAssociatedIdForTagId(['a', 'b']);
    expect(byTag.get('a')?.map((it) => it.associatedId)).toEqual(['tx1', 'tx2']);
    expect(byTag.get('b')?.map((it) => it.associatedId)).toEqual(['tx3']);
  });

  it('saving an existing association replaces it', async () => {
    await tags.saveAssociation(link('a', 'tx1'));
    await tags.saveAssociation(link('a', 'tx1', { lastSyncedTime: at(9) }));
    expect(await tags.findAllAssociations()).toEqual([link('a', 'tx1', { lastSyncedTime: at(9) })]);
  });

  it('association deletes', async () => {
    await tags.saveAssociations([link('a', 'tx1'), link('a', 'tx2'), link('b', 'tx1'), link('c', 'tx3')]);
    await tags.deleteAssociation('a', 'tx1');
    expect(await tags.findAllAssociations()).toHaveLength(3);
    await tags.deleteAssociationsByTagId('a');
    expect((await tags.findAllAssociations()).map((it) => it.tagId).sort()).toEqual(['b', 'c']);
    await tags.deleteAssociationsByAssociateId('tx1');
    expect((await tags.findAllAssociations()).map((it) => it.tagId)).toEqual(['c']);
    await tags.deleteAllAssociations();
    expect(await tags.findAllAssociations()).toEqual([]);
  });

  it('tag deletes', async () => {
    await tags.saveMany([tag({ id: 'a' }), tag({ id: 'b' })]);
    await tags.deleteById('a');
    expect(ids(await tags.findAll())).toEqual(['b']);
    await tags.deleteAll();
    expect(await tags.findAll()).toEqual([]);
  });
});
