/**
 * Characterization of `createCategory` / `editCategory` (Kotlin `CategoryCreator`): the returned category and the
 * rows each call adds / removes (sequential ids).
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file ran the old `CategoryCreator` (real app runtime)
 * and the new functions on identical copies of the same 5 data sets and compared the returned category and every
 * table row exactly — all equal; the snapshots were recorded from the unchanged new functions right after.
 * Difference: the old TS bridge threw on an edited category with a blank name / an icon with a space (its domain
 * conversion ran first); `editCategory` ignores the blank name and drops the invalid icon (cases below).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, tableChanges } from '../../../../test/tableDump';
import { findAllCategories } from './categories';
import { createCategory, editCategory, type CreateCategoryData } from './categoryCreator';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const EMPTY: DataSet = { ...plannedAndLoans(at('2022-05-20T12:00:00Z')), name: 'no categories', categories: [] };
const SETS: readonly DataSet[] = [...DATA_SETS, EMPTY];

async function runOn<T>(set: DataSet, f: () => Promise<T>) {
  await seed(set);
  const before = await dumpTables();
  resetUuids();
  const value = await f();
  return { value, changes: tableChanges(before, await dumpTables()) };
}

const CREATE: readonly CreateCategoryData[] = [
  { name: ' Gym ', color: 0xff00ff00 | 0, icon: ' Fitness ' },
  { name: 'Plain', color: -1, icon: null },
  { name: 'Bad icon', color: 0x10203040, icon: 'two words' },
  { name: '   ', color: 0, icon: null },
];

describe('categories (Kotlin CategoryCreator)', () => {
  beforeAll(() => inMemoryIvyRoomDatabase());
  afterAll(() => closeInMemoryDatabase());

  describe.each(SETS)('$name', (set) => {
    it('createCategory: the stored category is returned (null for a blank name)', async () => {
      const results: Record<string, unknown> = {};
      for (const data of CREATE) results[data.name] = await runOn(set, () => createCategory(data));
      expect(results).toMatchSnapshot();
    });

    it('editCategory of every category (renamed, recolored, new icon; blank name / invalid icon)', async () => {
      await seed(set);
      const edits = (await findAllCategories()).flatMap((it) => [
        it,
        { ...it, name: ' Renamed ', color: 7, icon: ' Leaf ', orderNum: 9 },
        { ...it, icon: null, isSynced: false },
        { ...it, name: '  ' },
        { ...it, icon: 'a b' },
      ]);
      const results: Record<string, unknown> = {};
      for (const [index, category] of edits.entries()) {
        results[`${index} ${category.id}`] = await runOn(set, () => editCategory(category));
      }
      expect(results).toMatchSnapshot();
    });
  });
});
