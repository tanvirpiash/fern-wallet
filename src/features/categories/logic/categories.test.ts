/**
 * Characterization of the category functions (domain pass D2a: Kotlin `CategoryRepository` / `CategoryMapper`) on
 * realistic data sets.
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared them with the old repository / mapper
 * (real app runtime) — all equal; the snapshots were recorded from the unchanged new functions right after. The
 * "adapter" tests check the thin `CategoryRepository` adapter the legacy code still uses.
 */
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { category, DATA_SETS, INVALID_ROWS, MULTI_CURRENCY, seed } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { fromDomainCategory, toDomainCategory } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/categories';
import {
  categoryRow,
  deleteAllCategories,
  deleteCategory,
  findAllCategories,
  findCategory,
  findMaxCategoryOrderNum,
  saveCategories,
  saveCategory,
  toValidCategory,
  validCategories,
  type Category,
} from './categories';

// the adapter isn't in the app layer any more (no new code calls it): built from its own layer
const old = <A>(f: (repository: CategoryRepository) => Effect.Effect<A>): Promise<A> =>
  runLegacy(Effect.provide(CategoryRepository.Tag.use(f), CategoryRepository.layer));

const line = (c: Category) =>
  `${c.id} ${JSON.stringify(c.name)} icon=${c.icon ?? '-'} order=${c.orderNum} synced=${c.isSynced}`;

describe('categories (CategoryRepository / CategoryMapper)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('reads (golden): findMaxOrderNum, findAll, findById of every row', async () => {
      const reads: Record<string, unknown> = {
        findMaxOrderNum: await findMaxCategoryOrderNum(),
        findAll: (await findAllCategories()).map(line),
      };
      for (const id of [...set.categories.map((it) => it.id), 'missing']) {
        const found = await findCategory(id);
        reads[`findById ${id}`] = found != null ? line(found) : null;
      }
      expect(reads).toMatchSnapshot();
      expect(validCategories(await table.findAll())).toEqual(await findAllCategories());
    });

    it('writes: save / saveMany store the toEntity row, deleteById removes it', async () => {
      const copies = (await findAllCategories()).map((it) => ({ ...it, id: `${it.id}-copy`, isSynced: false }));
      await saveCategories(copies);
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(copies.map(categoryRow));
      for (const it of copies) await deleteCategory(it.id);
      for (const it of copies) {
        await saveCategory(it);
        expect(await table.findById(it.id)).toEqual({ ...it, isSynced: true, isDeleted: false });
        await deleteCategory(it.id);
        expect(await table.findById(it.id)).toBeNull();
      }
    });

    it('adapter: CategoryRepository.findAll / findMaxOrderNum / save', async () => {
      expect(await old((r) => r.findAll())).toEqual((await findAllCategories()).map(toDomainCategory));
      expect(await old((r) => r.findMaxOrderNum())).toBe(await findMaxCategoryOrderNum());
      for (const it of await findAllCategories()) {
        const copy = { ...it, id: `${it.id}-copy`, isSynced: false };
        await old((r) => r.save(toDomainCategory(copy)));
        expect(await table.findById(copy.id)).toEqual(categoryRow(copy));
        expect(fromDomainCategory(toDomainCategory(copy))).toEqual(categoryRow(copy));
        await deleteCategory(copy.id);
      }
    });
  });

  it('deleteAll (and its adapter)', async () => {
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

    it('toValidCategory is pure', () => {
      expect(toValidCategory(category('x', { name: '  Food ', icon: ' Groceries ' }))).toMatchObject({
        name: 'Food',
        icon: 'groceries',
      });
      expect(toValidCategory(category('x', { isDeleted: true }))).toBeNull();
      expect(toValidCategory(category('x', { name: '   ' }))).toBeNull();
      expect(toValidCategory(category('x', { icon: 'two words' }))?.icon).toBeNull();
      expect(toValidCategory(category('x', { icon: ' ' }))?.icon).toBeNull();
    });
  });
});
