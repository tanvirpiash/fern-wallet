import { beforeAll, describe, expect, it } from 'vitest';
import { Color } from '@ivy/compose/ui/graphics';
import { CAR, FOOD, seedWallet } from '../../../../test/featureFixtures';
import { findAll } from '../data/categories';
import { createCategory, reorderCategories } from './categoryActions';
import { withNewOrderNum } from './categoryList';
import { SortOrder } from './sortOrder';
import { loadCategoriesWithStats } from './loadCategories';

// Runs the bridged legacy Acts (month range, transactions, category income/expense) on the real app runtime.
describe('loadCategoriesWithStats', () => {
  beforeAll(seedWallet);

  it("returns every category with this month's income/expenses in the base currency", async () => {
    const { baseCurrency, categories } = await loadCategoriesWithStats();
    expect(baseCurrency).toBe('USD');
    expect(
      categories.map((it) => [it.category.id.value, it.monthlyIncome, it.monthlyExpenses, it.monthlyBalance]),
    ).toEqual([
      [FOOD, 100, 50, 50],
      [CAR, 0, 5, -5],
    ]);
  });

  it('reorder (DEFAULT) stores the positions; create appends a trimmed category', async () => {
    const { categories } = await loadCategoriesWithStats();
    await reorderCategories(
      categories.toReversed().map((it, index) => withNewOrderNum(it, index)),
      SortOrder.DEFAULT,
    );
    expect((await findAll()).map((it) => [it.id, it.orderNum])).toEqual([
      [CAR, 0],
      [FOOD, 1],
    ]);

    await createCategory({ name: ' Gym ', color: Color(0xff112233 | 0), icon: null });
    await createCategory({ name: '   ', color: Color(0), icon: null });
    const rows = await findAll();
    expect(rows.map((it) => [it.name, it.orderNum])).toEqual([
      ['Car', 0],
      ['Food', 1],
      ['Gym', 2],
    ]);
    expect(rows[2]!.color).toBe(0xff112233 | 0);
  });
});
