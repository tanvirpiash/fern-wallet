/**
 * Budgets screen state: the budgets of the current month with their spending and totals; the reorder and budget
 * sheets; actions to create, edit, delete and reorder.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { useRef, useState } from 'react';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { BUDGETS_TABLE, type Budget } from '../data/budgets';
import { createBudget, deleteBudget, editBudget, reorderBudgets, type CreateBudgetData } from '../logic/budgetActions';
import { totalRemainingBudgetText, type DisplayBudget } from '../logic/budgetTotals';
import { loadBudgetsOverview, type BudgetCategory } from '../logic/loadBudgets';
import { PrefKey } from '@fern/core/storage/prefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const BUDGETS_SETTINGS: readonly string[] = [PrefKey.startDateOfMonth];

/** What the budget sheet edits (Kotlin `BudgetModalData`); a new `id` per opening. */
export interface BudgetModal {
  /** null → create */
  readonly budget: Budget | null;
  readonly baseCurrency: string;
  readonly categories: readonly BudgetCategory[];
  readonly id: number;
  readonly autoFocusKeyboard: boolean;
}

export function useBudgetsScreen() {
  const [reorderModalVisible, setReorderModalVisible] = useState(false);
  const [budgetModal, setBudgetModal] = useState<BudgetModal | null>(null);
  const modalId = useRef(0);

  const overview = useScreenQuery({
    queryKey: ['budgetsOverview'],
    meta: {
      tables: [BUDGETS_TABLE, CATEGORIES_TABLE, ACCOUNTS_TABLE, TRANSACTIONS_TABLE, SETTINGS_TABLE, RATES_IN_USE_TABLE],
      // the month's start day
      settings: BUDGETS_SETTINGS,
    },
    queryFn: loadBudgetsOverview,
  }).data;

  const baseCurrency = overview?.baseCurrency ?? '';
  const categories = overview?.categories ?? [];

  return {
    /** null while loading */
    overview: overview ?? null,
    baseCurrency,
    budgets: overview?.budgets ?? [],
    categories,
    totalRemainingBudgetText:
      overview != null
        ? totalRemainingBudgetText(overview.totalRemainingBudget, overview.categoryBudgetsTotal, baseCurrency)
        : null,

    reorderModalVisible,
    setReorderModalVisible,
    reorder: (newOrder: readonly DisplayBudget[]) => reorderBudgets(newOrder),

    budgetModal,
    /** Opens the budget sheet: edit `budget`, or create (null). Editing doesn't pop the keyboard (Kotlin). */
    openBudgetModal: (budget: Budget | null) =>
      setBudgetModal({ budget, baseCurrency, categories, id: ++modalId.current, autoFocusKeyboard: budget == null }),
    closeBudgetModal: () => setBudgetModal(null),
    createBudget: (data: CreateBudgetData) => createBudget(data),
    editBudget: (budget: Budget) => editBudget(budget),
    deleteBudget: (budget: Budget) => deleteBudget(budget),
  };
}
