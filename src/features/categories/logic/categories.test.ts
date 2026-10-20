/**
 * Characterization of the category functions (domain pass D2a: Kotlin `CategoryRepository` / `CategoryMapper`) on
 * realistic data sets.
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared them with the old repository / mapper
 * (real app runtime) — all equal; the snapshots were recorded from the unchanged new functions right after. The old
 * repository / mapper and the `CategoryRepository` adapter have been deleted since.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { category, DATA_SETS, INVALID_ROWS, MULTI_CURRENCY, seed } from '../../../../test/repositoryDataSets';
import { fromDomainCategory, toDomainCategory } from '@ivy/data/repository/tableModels';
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

const line = (c: Category) =>
  `${c.id} ${JSON.stringify(c.name)} icon=${c.icon ?? '-'} order=${c.orderNum} synced=${c.isSynced}`;

describe('categories (CategoryRepository / CategoryMapper)', () => {
  beforeAll(() => openInMemoryDatabase());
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

    it('tableModels: fromDomainCategory(toDomainCategory(category)) is its row', async () => {
      for (const it of await findAllCategories()) {
        const copy = { ...it, id: `${it.id}-copy`, isSynced: false };
        expect(fromDomainCategory(toDomainCategory(copy))).toEqual(categoryRow(copy));
      }
    });
  });

  it('deleteAll', async () => {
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
