/**
 * Tags as the app uses them (Kotlin `TagRepository` + `TagMapper`): the table rows the old domain mapping accepted,
 * normalized like the domain `Tag` — blank names are left out (the `isDeleted` column is ignored, like Kotlin), the
 * name is trimmed and the icon is trimmed + lower case (null when invalid). Writes store a tag / association the way
 * `toEntity` did (`lastSyncedTime = EPOCH`, `isDeleted = false`).
 *
 * The tag list is ordered newest first (creation time in whole seconds; stable), the order Kotlin's repository cache
 * gave it on every read after the first.
 */
import * as Crypto from 'expo-crypto';
import { appDb, type Db, transaction } from '@fern/core/db/database';
import { Instant } from '@js-joda/core';
import { nowInstant } from '@fern/core/time/clock';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import * as tags from '../data/tags';
import type { Tag, TagAssociation } from '../data/tags';

export type { Tag, TagAssociation };

/** Kotlin `TagRepository.MAX_SQL_LITE_QUERY_SIZE` (ids per `IN (…)` query). */
const MAX_SQL_LITE_QUERY_SIZE = 999;

/** Kotlin `TagMapper.toDomain` (null = `Either.Left`). */
export function toValidTag(row: Tag): Tag | null {
  const name = notBlankTrimmed(row.name);
  if (name == null) return null;
  return { ...row, name, icon: iconAsset(row.icon) };
}

const validTags = (rows: readonly Tag[]): Tag[] => rows.flatMap((row) => toValidTag(row) ?? []);

/** Kotlin `TagMapper.toEntity`: the row the repository writes for a tag. */
export function tagRow(tag: Tag): Tag {
  return { ...tag, lastSyncedTime: Instant.EPOCH, isDeleted: false };
}

/** Newest first by creation second (Kotlin `sortedByDescending { it.creationTimestamp.epochSecond }`). */
export function sortTags(list: readonly Tag[]): Tag[] {
  return [...list].sort((a, b) => b.dateTime.epochSecond() - a.dateTime.epochSecond());
}

// ---------------------------------------------------------------- reads

/** Kotlin `TagRepository.findAll()`: the valid tags, newest first. */
export async function findAllTags(): Promise<Tag[]> {
  return sortTags(validTags(await tags.findAll()));
}

/** Kotlin `TagRepository.findById(id)` */
export async function findTag(id: string): Promise<Tag | null> {
  const row = await tags.findById(id);
  return row != null ? toValidTag(row) : null;
}

/** Kotlin `TagRepository.findByIds(ids)`: the valid tags of `ids`, in `ids` order (missing ones left out). */
export async function findTagsByIds(ids: readonly string[], db: Db = appDb): Promise<Tag[]> {
  if (ids.length === 0) return [];
  const found = new Map(validTags(await tags.findByIds(ids, db)).map((it) => [it.id, it]));
  return ids.flatMap((id) => found.get(id) ?? []);
}

/** Kotlin `TagRepository.findByText(text)`: the valid tags whose name contains `text`. */
export async function findTagsByText(text: string): Promise<Tag[]> {
  return validTags(await tags.findByText(text));
}

/** Kotlin `TagRepository.findByAssociatedId(id)`: the valid tags of one transaction. */
export async function findTagsOf(associatedId: string, db: Db = appDb): Promise<Tag[]> {
  return validTags(await tags.findTagsByAssociatedId(associatedId, db));
}

/**
 * Kotlin `TagRepository.findByAssociatedId(ids)`: associated id → its valid tags (ids without a tag row are left
 * out; queried in chunks of 999 ids).
 */
export async function findTagsOfMany(associatedIds: readonly string[]): Promise<Map<string, Tag[]>> {
  const result = new Map<string, Tag[]>();
  for (let start = 0; start < associatedIds.length; start += MAX_SQL_LITE_QUERY_SIZE) {
    const chunk = associatedIds.slice(start, start + MAX_SQL_LITE_QUERY_SIZE);
    for (const [id, rows] of await tags.findTagsByAssociatedIds(chunk)) result.set(id, validTags(rows));
  }
  return result;
}

/**
 * Kotlin `TagRepository.findByAllTagsForAssociations()`: associated id → the tag ids of all its associations (also
 * those of tags that don't exist or don't map).
 */
export async function allTagIdsByAssociatedId(): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  for (const it of await tags.findAllAssociations()) {
    const list = result.get(it.associatedId);
    if (list) list.push(it.tagId);
    else result.set(it.associatedId, [it.tagId]);
  }
  return result;
}

// ---------------------------------------------------------------- writes

/** Kotlin `TagMapper.createNewTag(name = name)`: a new tag (transparent, no icon, created now). */
export function newTag(name: string, id: string = Crypto.randomUUID()): Tag {
  return {
    id,
    name,
    description: null,
    color: 0, // Color.TRANSPARENT
    icon: null,
    orderNum: 0.0,
    dateTime: nowInstant(),
    isDeleted: false,
    lastSyncedTime: Instant.EPOCH,
  };
}

/** Kotlin `TagRepository.save(tag)` */
export async function saveTag(tag: Tag): Promise<void> {
  await tags.save(tagRow(tag));
}

/** Kotlin `TagRepository.deleteById(id)`: the tag's associations, then the tag. */
export async function deleteTag(id: string): Promise<void> {
  await transaction(async (tx) => {
    await tags.deleteAssociationsByTagId(id, tx);
    await tags.deleteById(id, tx);
  });
}

/** Kotlin `TagRepository.deleteAll()`: every association, then every tag. */
export async function deleteAllTags(): Promise<void> {
  await transaction(async (tx) => {
    await tags.deleteAllAssociations(tx);
    await tags.deleteAll(tx);
  });
}

/** Kotlin `TagRepository.associateTagToEntity(associationId, tagId)` */
export async function associateTag(associatedId: string, tagId: string, db: Db = appDb): Promise<void> {
  await tags.saveAssociation({ tagId, associatedId, lastSyncedTime: Instant.EPOCH, isDeleted: false }, db);
}

/** Kotlin `TagRepository.removeTagAssociation(associationId, tagId)` */
export async function removeTagAssociation(associatedId: string, tagId: string, db: Db = appDb): Promise<void> {
  await tags.deleteAssociation(tagId, associatedId, db);
}
