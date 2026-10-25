import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { findAll, save, type Budget } from '../data/budgets';
import { createBudget, deleteBudget, editBudget, reorderBudgets } from './budgetActions';
import { determineBudgetType, isCategoryBudget, parseIds, serializeIds } from './budgetIds';
import {
  appBudgetMax,
  budgetProgress,
  calculateSpentAmount,
  calculateTotalRemainingBudget,
  categoryBudgetsTotal,
  totalRemainingBudgetText,
  type BudgetTransaction,
} from './budgetTotals';

const C1 = '11111111-1111-1111-1111-111111111111';
const C2 = '22222222-2222-2222-2222-222222222222';
const A1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const A2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

const budget = (overrides: Partial<Budget> = {}): Budget => ({
  name: 'Food',
  amount: 100,
  categoryIdsSerialized: null,
  accountIdsSerialized: null,
  isSynced: true,
  isDeleted: false,
  orderId: 0,
  id: 'b1',
  ...overrides,
});

const trn = (overrides: Partial<BudgetTransaction>): BudgetTransaction => ({
  type: 'Expense',
  accountId: A1,
  categoryId: C1,
  baseAmount: 10,
  ...overrides,
});

describe('budget ids', () => {
  it('parses comma-separated UUIDs like java.util.UUID', () => {
    expect(parseIds(null)).toEqual([]);
    expect(parseIds(`${C1},${C2}`)).toEqual([C1, C2]);
    expect(parseIds('ABC-1-2-3-4')).toEqual(['00000abc-0001-0002-0003-000000000004']);
    // one invalid id → none (Kotlin catches the exception)
    expect(parseIds(`${C1},nope`)).toEqual([]);
    expect(parseIds('')).toEqual([]);
    expect(serializeIds([C1, C2])).toBe(`${C1},${C2}`);
  });

  it('a budget with categories is a category budget', () => {
    expect(isCategoryBudget(budget({ categoryIdsSerialized: C1 }))).toBe(true);
    expect(isCategoryBudget(budget({ categoryIdsSerialized: '  ' }))).toBe(false);
    expect(isCategoryBudget(budget({ categoryIdsSerialized: null }))).toBe(false);
  });

  it('names the budget type', () => {
    expect(determineBudgetType(0)).toBe('Total Budget');
    expect(determineBudgetType(1)).toBe('Category Budget');
    expect(determineBudgetType(3)).toBe('Multi-Category (3) Budget');
  });
});

describe('budget totals (BudgetViewModel)', () => {
  const transactions = [
    trn({ baseAmount: 10 }),
    trn({ categoryId: C2, baseAmount: 20 }),
    trn({ accountId: A2, baseAmount: 40 }),
    trn({ categoryId: null, baseAmount: 80 }),
    trn({ type: 'Income', baseAmount: 1000 }),
    trn({ type: 'Transfer', baseAmount: 1000 }),
    trn({ baseAmount: null }),
  ];

  it('spent = expenses in the budget accounts and categories (no filter = all)', () => {
    expect(calculateSpentAmount(budget(), transactions)).toBe(150);
    expect(calculateSpentAmount(budget({ categoryIdsSerialized: C1 }), transactions)).toBe(50);
    expect(calculateSpentAmount(budget({ categoryIdsSerialized: `${C1},${C2}` }), transactions)).toBe(70);
    expect(calculateSpentAmount(budget({ accountIdsSerialized: A1 }), transactions)).toBe(110);
    expect(calculateSpentAmount(budget({ accountIdsSerialized: A2, categoryIdsSerialized: C2 }), transactions)).toBe(0);
  });

  it('app budget max, category budgets total and the remaining budget', () => {
    const budgets = [
      budget({ id: 'app1', amount: 300 }),
      budget({ id: 'app2', amount: 500 }),
      budget({ id: 'cat1', amount: 100, categoryIdsSerialized: C1 }),
      budget({ id: 'cat2', amount: 50, categoryIdsSerialized: C2 }),
    ];
    expect(appBudgetMax(budgets)).toBe(500);
    expect(appBudgetMax(budgets.slice(2))).toBe(0);
    expect(categoryBudgetsTotal(budgets)).toBe(150);
    const display = budgets.map((it) => ({ budget: it, spentAmount: calculateSpentAmount(it, transactions) }));
    // the app budgets' spending doesn't count
    expect(calculateTotalRemainingBudget(display, 150)).toBe(150 - 50 - 20);
  });

  it('remaining budget text only with category budgets', () => {
    expect(totalRemainingBudgetText(10, 0, 'USD')).toBeNull();
    expect(totalRemainingBudgetText(10, 100, 'USD')).toMatch(/^Total Remaining Budget: 10(\.00)? USD$/);
    expect(totalRemainingBudgetText(-25, 100, 'USD')).toMatch(/^Budget exceeded by 25(\.00)? USD$/);
  });

  it('sums without floating-point residue (0.1 + 0.2 spent of a 0.3 budget is not exceeded)', () => {
    const small = [trn({ baseAmount: 0.1 }), trn({ baseAmount: 0.2 })];
    expect(calculateSpentAmount(budget({ amount: 0.3 }), small)).toBe(0.3);
    const cat = budget({ amount: 3.3, categoryIdsSerialized: C1 });
    const spent = calculateSpentAmount(cat, [trn({ baseAmount: 1.1 }), trn({ baseAmount: 2.2 })]);
    expect(spent).toBe(3.3);
    expect(categoryBudgetsTotal([cat, budget({ amount: 0.1, categoryIdsSerialized: C2 }), cat])).toBe(6.7);
    expect(calculateTotalRemainingBudget([{ budget: cat, spentAmount: spent }], 3.3)).toBe(0);
    expect(budgetProgress(0.3, 0.30000000000000004)?.exceeded).toBe(false);
  });

  it('exceeded only by at least a displayed cent', () => {
    expect(totalRemainingBudgetText(-0.004, 100, 'USD')).toBe('Total Remaining Budget: 0.00 USD');
    expect(totalRemainingBudgetText(-0.01, 100, 'USD')).toBe('Budget exceeded by 0.01 USD');
    expect(budgetProgress(100, 100.004)).toEqual({ percentSpent: 1.00004, exceeded: false, left: 0 });
    expect(budgetProgress(100, 100.01)?.exceeded).toBe(true);
    expect(budgetProgress(100, 150)).toEqual({ percentSpent: 1.5, exceeded: true, left: 50 });
    expect(budgetProgress(100, 0)).toEqual({ percentSpent: 0, exceeded: false, left: 100 });
    // a 0 budget shows no battery
    expect(budgetProgress(0, 50)).toBeNull();
  });
});

describe('budget writes (BudgetCreator)', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('creates after the last budget, trimmed and unsynced; ignores invalid input', async () => {
    await createBudget({ name: '  ', amount: 10, categoryIdsSerialized: null, accountIdsSerialized: null });
    await createBudget({ name: 'Zero', amount: 0, categoryIdsSerialized: null, accountIdsSerialized: null });
    expect(await findAll()).toEqual([]);

    await createBudget({ name: ' Food ', amount: 10, categoryIdsSerialized: C1, accountIdsSerialized: '' });
    await createBudget({ name: 'All', amount: 20, categoryIdsSerialized: '', accountIdsSerialized: '' });
    const all = await findAll();
    expect(all.map((it) => [it.name, it.amount, it.orderId, it.categoryIdsSerialized, it.isSynced])).toEqual([
      ['Food', 10, 0, C1, false],
      ['All', 20, 1, '', false],
    ]);
    expect(all[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('edits (unsynced), ignoring invalid edits; deletes', async () => {
    await save(budget());
    await editBudget(budget({ name: 'Groceries', amount: 70 }));
    await editBudget(budget({ name: ' ', amount: 70 }));
    await editBudget(budget({ amount: -1 }));
    expect(await findAll()).toEqual([budget({ name: 'Groceries', amount: 70, isSynced: false })]);

    await deleteBudget(budget());
    expect(await findAll()).toEqual([]);
  });

  it('reorder stores the positions as orderId', async () => {
    await save(budget({ id: 'x', orderId: 0 }));
    await save(budget({ id: 'y', orderId: 1 }));
    await reorderBudgets([
      { budget: budget({ id: 'y', orderId: 1 }), spentAmount: 0 },
      { budget: budget({ id: 'x', orderId: 0 }), spentAmount: 0 },
    ]);
    expect((await findAll()).map((it) => [it.id, it.orderId, it.isSynced])).toEqual([
      ['y', 0, false],
      ['x', 1, false],
    ]);
  });
});
