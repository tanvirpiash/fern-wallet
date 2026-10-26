/**
 * The `tags` and `tags_association` tables (Kotlin `TagDao` + `WriteTagDao`, `TagAssociationDao` +
 * `WriteTagAssociationDao`). A tag association links a tag to an "associated" row (a transaction). Dates are
 * `Instant` columns (epoch millis); `lastSyncedTime`/`isDeleted` are obsolete cloud-sync columns.
 *
 * Tag functions keep the DAO names; the association functions carry `Association(s)` in their names where a DAO name
 * would collide (`findAllAssociations`, `saveAssociations`, …).
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, insertOrReplaceSql, toBoolean, upsertSql } from '@fern/core/db/sql';
import { epochMilliToInstant, instantToEpochMilli } from '@fern/core/time/dbTime';

export const TAGS_TABLE = 'tags';
export const TAGS_ASSOCIATION_TABLE = 'tags_association';

export interface Tag {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  /** creation time (backup JSON name: `creationTime`) */
  readonly dateTime: Instant;
  readonly isDeleted: boolean;
  /** backup JSON name: `lastSyncTime` */
  readonly lastSyncedTime: Instant;
}

export interface TagRow {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly dateTime: number;
  readonly isDeleted: number;
  readonly lastSyncedTime: number;
}

export interface TagAssociation {
  readonly tagId: string;
  readonly associatedId: string;
  /** backup JSON name: `lastSyncTime` */
  readonly lastSyncedTime: Instant;
  readonly isDeleted: boolean;
}

export interface TagAssociationRow {
  readonly tagId: string;
  readonly associatedId: string;
  readonly lastSyncedTime: number;
  readonly isDeleted: number;
}

const TAG_COLUMNS = [
  'id',
  'name',
  'description',
  'color',
  'icon',
  'orderNum',
  'dateTime',
  'isDeleted',
  'lastSyncedTime',
] as const;
const ASSOCIATION_COLUMNS = ['tagId', 'associatedId', 'lastSyncedTime', 'isDeleted'] as const;

export function toTag(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    color: row.color,
    icon: row.icon ?? null,
    orderNum: row.orderNum,
    dateTime: epochMilliToInstant(row.dateTime),
    isDeleted: toBoolean(row.isDeleted),
    lastSyncedTime: epochMilliToInstant(row.lastSyncedTime),
  };
}

export function toTagRow(value: Tag): TagRow {
  return {
    ...value,
    dateTime: instantToEpochMilli(value.dateTime),
    isDeleted: fromBoolean(value.isDeleted),
    lastSyncedTime: instantToEpochMilli(value.lastSyncedTime),
  };
}

export function toTagAssociation(row: TagAssociationRow): TagAssociation {
  return {
    tagId: row.tagId,
    associatedId: row.associatedId,
    lastSyncedTime: epochMilliToInstant(row.lastSyncedTime),
    isDeleted: toBoolean(row.isDeleted),
  };
}

export function toTagAssociationRow(value: TagAssociation): TagAssociationRow {
  return {
    ...value,
    lastSyncedTime: instantToEpochMilli(value.lastSyncedTime),
    isDeleted: fromBoolean(value.isDeleted),
  };
}

/** Groups rows into a map keyed by `key(row)`, in row order (Room's multimap `LinkedHashMap`). */
function groupBy<R, V>(rows: readonly R[], key: (row: R) => string, value: (row: R) => V): Map<string, V[]> {
  const result = new Map<string, V[]>();
  for (const row of rows) {
    const k = key(row);
    const list = result.get(k);
    if (list) list.push(value(row));
    else result.set(k, [value(row)]);
  }
  return result;
}

// ---------------------------------------------------------------- tag reads (TagDao)

export async function findAll(db: Db = appDb): Promise<Tag[]> {
  return (await db.queryAll<TagRow>('SELECT * FROM tags ORDER BY orderNum ASC')).map(toTag);
}

/** Kotlin `findByIds(id: UUID)` (the single-id overload). */
export async function findById(id: string, db: Db = appDb): Promise<Tag | null> {
  const row = await db.queryFirst<TagRow>('SELECT * FROM tags WHERE id = :id', { id });
  return row == null ? null : toTag(row);
}

export async function findByIds(ids: readonly string[], db: Db = appDb): Promise<Tag[]> {
  return (await db.queryAll<TagRow>('SELECT * FROM tags WHERE id in (:ids)', { ids })).map(toTag);
}

export async function findByText(text: string, db: Db = appDb): Promise<Tag[]> {
  return (await db.queryAll<TagRow>("SELECT * FROM tags WHERE name LIKE '%' || :text ||'%'", { text })).map(toTag);
}

/** associated id → its tags, by tag id (the order the primary key gave before the `associatedId` index). */
export async function findTagsByAssociatedIds(ids: readonly string[], db: Db = appDb): Promise<Map<string, Tag[]>> {
  const rows = await db.queryAll<TagRow & { readonly associatedId: string }>(
    'SELECT tags.*,tags_association.associatedId FROM tags LEFT JOIN tags_association ON tags.id = tags_association.tagId ' +
      'WHERE associatedId IN (:ids) ORDER BY tags_association.tagId',
    { ids },
  );
  return groupBy(rows, (row) => String(row.associatedId), toTag);
}

export async function findTagsByAssociatedId(id: string, db: Db = appDb): Promise<Tag[]> {
  const rows = await db.queryAll<TagRow>(
    'SELECT tags.* FROM tags JOIN tags_association ON tags.id = tags_association.tagId WHERE associatedId = :id ORDER BY tags_association.tagId',
    { id },
  );
  return rows.map(toTag);
}

// ---------------------------------------------------------------- tag writes (WriteTagDao)

const TAG_UPSERT = upsertSql(TAGS_TABLE, TAG_COLUMNS, ['id']);
const TAG_INSERT_OR_REPLACE = insertOrReplaceSql(TAGS_TABLE, TAG_COLUMNS);

const tagValues = (tag: Tag) => {
  const row = toTagRow(tag);
  return TAG_COLUMNS.map((c) => row[c]);
};

/** `@Upsert` (Kotlin `save(value: TagEntity)`) */
export async function save(value: Tag, db: Db = appDb): Promise<void> {
  await db.executeMany(TAGS_TABLE, TAG_UPSERT, [tagValues(value)]);
}

/** `@Insert(onConflict = REPLACE)` (Kotlin `save(value: List<TagEntity>)`, one transaction) */
export async function saveMany(values: readonly Tag[], db: Db = appDb): Promise<void> {
  await db.executeMany(TAGS_TABLE, TAG_INSERT_OR_REPLACE, values.map(tagValues));
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags');
}

// ---------------------------------------------------------------- association reads (TagAssociationDao)

/** Kotlin `TagAssociationDao.findAll` */
export async function findAllAssociations(db: Db = appDb): Promise<TagAssociation[]> {
  return (await db.queryAll<TagAssociationRow>('SELECT * FROM tags_association')).map(toTagAssociation);
}

/** Kotlin `TagAssociationDao.findById` (the first association of the tag) */
export async function findAssociationById(id: string, db: Db = appDb): Promise<TagAssociation | null> {
  const row = await db.queryFirst<TagAssociationRow>('SELECT * FROM tags_association WHERE tagId = :id', { id });
  return row == null ? null : toTagAssociation(row);
}

/** Kotlin `TagAssociationDao.findByAssociatedId` (the first association of the row) */
export async function findAssociationByAssociatedId(
  associatedId: string,
  db: Db = appDb,
): Promise<TagAssociation | null> {
  const row = await db.queryFirst<TagAssociationRow>(
    'SELECT * FROM tags_association WHERE associatedId = :associatedId',
    {
      associatedId,
    },
  );
  return row == null ? null : toTagAssociation(row);
}

/** tag id → its associations (row order). */
export async function findByAllAssociatedIdForTagId(
  tagIds: readonly string[],
  db: Db = appDb,
): Promise<Map<string, TagAssociation[]>> {
  const rows = await db.queryAll<TagAssociationRow>('SELECT * FROM tags_association WHERE tagId in (:tagIds)', {
    tagIds,
  });
  return groupBy(rows, (row) => String(row.tagId), toTagAssociation);
}

// ---------------------------------------------------------------- association writes (WriteTagAssociationDao)

const ASSOCIATION_INSERT_OR_REPLACE = insertOrReplaceSql(TAGS_ASSOCIATION_TABLE, ASSOCIATION_COLUMNS);

/** `@Insert(onConflict = REPLACE)` (Kotlin `WriteTagAssociationDao.save(value)`) */
export async function saveAssociation(value: TagAssociation, db: Db = appDb): Promise<void> {
  await saveAssociations([value], db);
}

/** `@Insert(onConflict = REPLACE)` (Kotlin `WriteTagAssociationDao.save(values)`, one transaction) */
export async function saveAssociations(values: readonly TagAssociation[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    TAGS_ASSOCIATION_TABLE,
    ASSOCIATION_INSERT_OR_REPLACE,
    values.map((v) => {
      const row = toTagAssociationRow(v);
      return ASSOCIATION_COLUMNS.map((c) => row[c]);
    }),
  );
}

/** Kotlin `WriteTagAssociationDao.deleteAll` */
export async function deleteAllAssociations(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags_association');
}

/** Kotlin `WriteTagAssociationDao.deleteId` */
export async function deleteAssociation(tagId: string, associatedId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags_association WHERE tagId = :tagId AND associatedId = :associatedId', {
    tagId,
    associatedId,
  });
}

export async function deleteAssociationsByTagId(tagId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags_association WHERE tagId = :tagId', { tagId });
}

export async function deleteAssociationsByAssociateId(associatedId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM tags_association WHERE associatedId = :associatedId', { associatedId });
}
