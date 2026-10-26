/**
 * Characterization of the category statistics (Kotlin `WalletCategoryLogic`) on the repository data sets: every
 * category × account filter × range, the given-list variants, the unspecified ones and the planned sections. (The
 * date-divider history is covered by the screen's golden test.)
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file compared every value (and every returned
 * transaction, as the legacy model) with the old `WalletCategoryLogic` (real app runtime) on the same 5 data sets —
 * all equal; the snapshots were recorded from the unchanged new functions right after.
 *
 * Snapshot change 2026-10-25 (user decision "missing exchange rate"): an amount whose currency has no exchange rate
 * (or whose code is written differently from the stored rate's) is left out of the totals instead of counted 1:1.
 */
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetClock, setClock } from '@fern/core/time/clock';
import type { FromToTimeRange } from '@fern/core/time/period';
import { findAll as findAllTransactionRows, TransactionType } from '@fern/features/transactions/data/transactions';
import { findAllCategories } from './categories';
import {
  calculateCategoryExpenses,
  calculateCategoryIncome,
  calculateUnspecifiedBalance,
  calculateUnspecifiedExpenses,
  calculateUnspecifiedIncome,
  categoryBalance,
  historyByCategory,
  historyUnspecified,
  overdueByCategory,
  overdueUnspecified,
  sumOfAccounts,
  upcomingByCategory,
  upcomingUnspecified,
  type CategoryDue,
} from './categoryLogic';

const NOW = Instant.parse('2022-05-20T12:00:00Z');
const SETS: readonly DataSet[] = [...DATA_SETS, plannedAndLoans(NOW)];

const days = (n: number) => NOW.plusSeconds(n * 86_400);
const RANGES: readonly FromToTimeRange[] = [
  { from: days(-30), to: days(30) },
  { from: null, to: null },
  { from: days(1), to: days(60) },
  { from: days(-60), to: days(-1) },
];
const FILTERS: readonly ReadonlySet<string>[] = [new Set(), new Set(['usd']), new Set(['eur', 'gbp', 'none'])];

/** value or "error" (no settings row) */
const settled = <T>(p: Promise<T>): Promise<string> => p.then(String, () => 'error');
const ids = (list: readonly { readonly id: string }[]) => list.map((it) => it.id).join(',');
const due = (p: Promise<CategoryDue>) =>
  p.then(
    (it) => `[${ids(it.trns)}] +${it.income} -${it.expenses}`,
    () => 'error',
  );

describe('category statistics (Kotlin WalletCategoryLogic)', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  describe.each(SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('balance, income, expenses, history and planned sections of every category', async () => {
      const lines: string[] = [];
      for (const category of await findAllCategories()) {
        for (const [r, range] of RANGES.entries()) {
          for (const [f, filter] of FILTERS.entries()) {
            const history = await historyByCategory(category.id, range, filter);
            lines.push(
              `${category.id} range ${r} filter ${f}: [${ids(history)}] balance ${await settled(categoryBalance(history))}` +
                ` income ${await settled(calculateCategoryIncome(category.id, range, filter))}` +
                ` expenses ${await settled(calculateCategoryExpenses(category.id, range, filter))}`,
            );
          }
          lines.push(`${category.id} range ${r}: upcoming ${await due(upcomingByCategory(category.id, range))}`);
          lines.push(`${category.id} range ${r}: overdue ${await due(overdueByCategory(category.id, range))}`);
        }
      }
      expect(lines).toMatchSnapshot();
    });

    it('given lists: balance / income / expenses of the filtered accounts', async () => {
      const rows = await findAllTransactionRows();
      const lines: string[] = [];
      for (const [f, filter] of FILTERS.entries()) {
        const income = rows.filter((it) => it.type === TransactionType.INCOME);
        const expenses = rows.filter((it) => it.type === TransactionType.EXPENSE);
        lines.push(
          `filter ${f}: income ${await settled(sumOfAccounts(income, filter))}` +
            ` expenses ${await settled(sumOfAccounts(expenses, filter))}` +
            ` balance ${await settled(categoryBalance(rows.filter((it) => filter.size === 0 || filter.has(it.accountId))))}`,
        );
      }
      expect(lines).toMatchSnapshot();
    });

    it('unspecified: balance, income, expenses, history, planned sections', async () => {
      const lines: string[] = [];
      for (const [r, range] of RANGES.entries()) {
        lines.push(
          `range ${r}: balance ${await settled(calculateUnspecifiedBalance(range))}` +
            ` income ${await settled(calculateUnspecifiedIncome(range))}` +
            ` expenses ${await settled(calculateUnspecifiedExpenses(range))}` +
            ` history [${ids(await historyUnspecified(range))}]`,
        );
        lines.push(`range ${r}: upcoming ${await due(upcomingUnspecified(range))}`);
        lines.push(`range ${r}: overdue ${await due(overdueUnspecified(range))}`);
      }
      expect(lines).toMatchSnapshot();
    });
  });
});
