/**
 * Equivalence of `createCategory` / `editCategory` with Kotlin `CategoryCreator` (old unit through the real app
 * runtime): each runs on an identical copy of the data set; the returned category and every table row are compared
 * exactly (same generated ids).
 */
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, type TableDump } from '../../../../test/tableDump';
import { Color } from '@ivy/compose/ui/graphics';
import { runLegacy } from '@ivy/core/legacy';
import { fromDomainCategory, toDomainCategory } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import type { Category } from '../data/categories';
import { findAllCategories } from './categories';
import { createCategory, editCategory, type CreateCategoryData } from './categoryCreator';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const EMPTY: DataSet = { ...plannedAndLoans(at('2022-05-20T12:00:00Z')), name: 'no categories', categories: [] };
const SETS: readonly DataSet[] = [...DATA_SETS, EMPTY];

interface Run<T> {
  readonly value?: T;
  readonly error?: string;
  readonly tables: TableDump;
}

async function runOn<T>(set: DataSet, f: () => Promise<T>): Promise<Run<T>> {
  await seed(set);
  resetUuids();
  try {
    const value = await f();
    return { value, tables: await dumpTables() };
  } catch (e) {
    return { error: String(e), tables: await dumpTables() };
  }
}

const CREATE: readonly CreateCategoryData[] = [
  { name: ' Gym ', color: 0xff00ff00 | 0, icon: ' Fitness ' },
  { name: 'Plain', color: -1, icon: null },
  { name: 'Bad icon', color: 0x10203040, icon: 'two words' },
  { name: '   ', color: 0, icon: null },
];

describe('categories (CategoryCreator)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(SETS)('$name', (set) => {
    it('createCategory: the stored category is returned (null for a blank name)', async () => {
      for (const data of CREATE) {
        const before = await runOn(set, async () => {
          let created: Category | null = null;
          await runLegacy(
            CategoryCreator.Tag.use((it) =>
              it.createCategory({ ...data, color: Color(data.color) }, (c) =>
                Effect.sync(() => {
                  created = fromDomainCategory(c);
                }),
              ),
            ),
          );
          return created;
        });
        const after = await runOn(set, () => createCategory(data));
        expect(after, data.name).toEqual(before);
      }
    });

    it('editCategory of every category (renamed, recolored, new icon)', async () => {
      await seed(set);
      const edits = (await findAllCategories()).flatMap((it) => [
        it,
        { ...it, name: ' Renamed ', color: 7, icon: ' Leaf ', orderNum: 9 },
        { ...it, icon: null, isSynced: false },
      ]);
      for (const category of edits) {
        const before = await runOn(set, () =>
          runLegacy(CategoryCreator.Tag.use((it) => it.editCategory(toDomainCategory(category), () => Effect.void))),
        );
        const after = await runOn(set, () => editCategory(category));
        expect(after, category.id).toEqual(before);
      }
    });
  });
});
