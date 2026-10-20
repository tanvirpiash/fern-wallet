/**
 * Equivalence (domain pass D2a) of the category functions with the old `CategoryRepository` / `CategoryMapper` (real
 * app runtime, realistic data sets), plus a characterization of the new functions (inline snapshots recorded after
 * old and new matched).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, INVALID_ROWS, MULTI_CURRENCY, seed } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { CategoryId } from '@ivy/data/model/Category';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { fromDomainCategory, toDomainCategory } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/categories';
import {
  deleteAllCategories,
  deleteCategory,
  findAllCategories,
  findCategory,
  findMaxCategoryOrderNum,
  saveCategories,
  saveCategory,
  validCategories,
  type Category,
} from './categories';

const old = <A>(f: (repository: CategoryRepository) => import('effect/Effect').Effect<A>): Promise<A> =>
  runLegacy(CategoryRepository.Tag.use(f));

const line = (c: Category) =>
  `${c.id} ${JSON.stringify(c.name)} icon=${c.icon ?? '-'} order=${c.orderNum} synced=${c.isSynced}`;

describe('categories ≡ CategoryRepository / CategoryMapper', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('findMaxOrderNum (before any findAll: the table maximum)', async () => {
      expect(await findMaxCategoryOrderNum()).toBe(await old((r) => r.findMaxOrderNum()));
    });

    it('findAll (first read and the memoized one); validCategories of the rows', async () => {
      const actual = (await findAllCategories()).map(toDomainCategory);
      expect(actual).toEqual(await old((r) => r.findAll()));
      expect(actual).toEqual(await old((r) => r.findAll()));
      expect(validCategories(await table.findAll()).map(toDomainCategory)).toEqual(actual);
    });

    it('findById of every row (deleted, blank and missing ones too)', async () => {
      for (const id of [...set.categories.map((it) => it.id), 'missing']) {
        const actual = await findCategory(id);
        expect(actual != null ? toDomainCategory(actual) : null).toEqual(await old((r) => r.findById(CategoryId(id))));
      }
    });

    it('save / saveMany / delete write the same rows', async () => {
      const copies = (await findAllCategories()).map((it) => ({ ...it, id: `${it.id}-copy`, isSynced: false }));
      await old((r) => r.saveMany(copies.map(toDomainCategory)));
      const oldRows = await Promise.all(copies.map((it) => table.findById(it.id)));
      for (const it of copies) await old((r) => r.deleteById(CategoryId(it.id)));
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(copies.map(() => null));

      await saveCategories(copies);
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(oldRows);
      for (const it of copies) await deleteCategory(it.id);

      for (const it of copies) {
        await old((r) => r.save(toDomainCategory(it)));
        const oldRow = await table.findById(it.id);
        await table.deleteById(it.id);
        await saveCategory(it);
        expect(await table.findById(it.id)).toEqual(oldRow);
        await table.deleteById(it.id);
      }
    });

    it('fromDomainCategory ≡ CategoryMapper.toEntity', async () => {
      for (const it of await old((r) => r.findAll())) {
        expect(fromDomainCategory(it)).toEqual({ ...(await findCategory(it.id.value)), isSynced: true });
      }
    });
  });

  it('deleteAll ≡ CategoryRepository.deleteAll', async () => {
    await seed(MULTI_CURRENCY);
    await old((r) => r.deleteAll());
    expect(await table.findAll()).toEqual([]);
    await seed(MULTI_CURRENCY);
    await deleteAllCategories();
    expect(await table.findAll()).toEqual([]);
  });

  describe('characterization', () => {
    it('multi-currency', async () => {
      await seed(MULTI_CURRENCY);
      expect((await findAllCategories()).map(line)).toMatchInlineSnapshot(`
        [
          "car "Car" icon=- order=0 synced=false",
          "food "Food" icon=groceries order=1 synced=false",
        ]
      `);
    });

    it('invalid rows', async () => {
      await seed(INVALID_ROWS);
      expect((await findAllCategories()).map(line)).toMatchInlineSnapshot(`
        [
          "ok "Ok" icon=upper order=0 synced=false",
          "icon "Icon" icon=- order=2 synced=false",
          "emptyIcon "Empty icon" icon=- order=3 synced=false",
        ]
      `);
      expect(await findMaxCategoryOrderNum()).toBe(3);
    });
  });
});
