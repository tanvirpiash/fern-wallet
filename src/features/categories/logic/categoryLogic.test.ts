/**
 * Equivalence of the category statistics with Kotlin `WalletCategoryLogic` (old unit through the real app runtime)
 * on the repository data sets: every category × account filter × range, the given-list variants, the unspecified
 * ones and the planned sections. (The date-divider history is covered by the screen's golden test.)
 */
import * as Effect from 'effect/Effect';
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { resetClock, setClock } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { toDomainCategory, toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { findAll as findAllTransactionRows, TransactionType } from '@ivy/features/transactions/data/transactions';
import { WalletCategoryLogic } from '@ivy/wallet/domain/deprecated/logic/WalletCategoryLogic';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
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

const old = <A>(f: (logic: WalletCategoryLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(WalletCategoryLogic.Tag.use(f));

/** value or "error" (no settings row) */
const settled = <T>(p: Promise<T>): Promise<T | 'error'> =>
  p.then(
    (it) => it,
    () => 'error' as const,
  );

describe('category statistics (WalletCategoryLogic)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  describe.each(SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('balance, income, expenses, history and planned sections of every category', async () => {
      for (const row of await findAllCategories()) {
        const category = toDomainCategory(row);
        for (const range of RANGES) {
          for (const filter of FILTERS) {
            const history = await historyByCategory(row.id, range, filter);
            expect(history.map((it) => toLegacyTransaction(it))).toEqual(
              await old((it) => it.historyByCategory(category, range, filter)),
            );
            expect(await settled(categoryBalance(history))).toEqual(
              await settled(old((it) => it.calculateCategoryBalance(category, range, filter))),
            );
            expect(await settled(calculateCategoryIncome(row.id, range, filter))).toEqual(
              await settled(old((it) => it.calculateCategoryIncome(category, range, filter))),
            );
            expect(await settled(calculateCategoryExpenses(row.id, range, filter))).toEqual(
              await settled(old((it) => it.calculateCategoryExpenses(category, range, filter))),
            );
          }
          const upcoming = await settled(upcomingByCategory(row.id, range));
          const overdue = await settled(overdueByCategory(row.id, range));
          expect(upcoming === 'error' ? upcoming : upcoming.trns.map((it) => toLegacyTransaction(it))).toEqual(
            upcoming === 'error' ? 'error' : await old((it) => it.upcomingByCategoryLegacy(category, range)),
          );
          expect(overdue === 'error' ? overdue : overdue.trns.map((it) => toLegacyTransaction(it))).toEqual(
            overdue === 'error' ? 'error' : await old((it) => it.overdueByCategoryLegacy(category, range)),
          );
          expect(upcoming === 'error' ? upcoming : [upcoming.income, upcoming.expenses]).toEqual(
            upcoming === 'error'
              ? await settled(old((it) => it.calculateUpcomingIncomeByCategory(category, range)))
              : [
                  await old((it) => it.calculateUpcomingIncomeByCategory(category, range)),
                  await old((it) => it.calculateUpcomingExpensesByCategory(category, range)),
                ],
          );
          expect(overdue === 'error' ? overdue : [overdue.income, overdue.expenses]).toEqual(
            overdue === 'error'
              ? await settled(old((it) => it.calculateOverdueIncomeByCategory(category, range)))
              : [
                  await old((it) => it.calculateOverdueIncomeByCategory(category, range)),
                  await old((it) => it.calculateOverdueExpensesByCategory(category, range)),
                ],
          );
        }
      }
    });

    it('given lists: balance / income / expenses of the filtered accounts', async () => {
      const rows = (await findAllTransactionRows()).filter(
        (it) => Number.isFinite(it.amount) && Number.isFinite(it.toAmount ?? 0),
      );
      const legacy = rows.map((it) => toLegacyTransaction(it));
      const category = toDomainCategory({
        name: 'x',
        color: 0,
        icon: null,
        orderNum: 0,
        isSynced: false,
        isDeleted: false,
        id: 'unused',
      });
      for (const filter of FILTERS) {
        const income = rows.filter((it) => it.type === TransactionType.INCOME);
        const expenses = rows.filter((it) => it.type === TransactionType.EXPENSE);
        expect(await settled(sumOfAccounts(income, filter))).toEqual(
          await settled(
            old((it) =>
              it.calculateCategoryIncome(
                legacy.filter((t) => t.type === TransactionType.INCOME),
                filter,
              ),
            ),
          ),
        );
        expect(await settled(sumOfAccounts(expenses, filter))).toEqual(
          await settled(
            old((it) =>
              it.calculateCategoryExpenses(
                legacy.filter((t) => t.type === TransactionType.EXPENSE),
                filter,
              ),
            ),
          ),
        );
        if (legacy.length > 0) {
          expect(
            await settled(categoryBalance(rows.filter((it) => filter.size === 0 || filter.has(it.accountId)))),
          ).toEqual(await settled(old((it) => it.calculateCategoryBalance(category, RANGES[0]!, filter, legacy))));
        }
      }
    });

    it('unspecified: balance, income, expenses, history, planned sections', async () => {
      for (const range of RANGES) {
        expect(await settled(calculateUnspecifiedBalance(range))).toEqual(
          await settled(old((it) => it.calculateUnspecifiedBalance(range))),
        );
        expect(await settled(calculateUnspecifiedIncome(range))).toEqual(
          await settled(old((it) => it.calculateUnspecifiedIncome(range))),
        );
        expect(await settled(calculateUnspecifiedExpenses(range))).toEqual(
          await settled(old((it) => it.calculateUnspecifiedExpenses(range))),
        );
        const history = await historyUnspecified(range);
        const oldHistory = await settled(old((it) => it.historyUnspecified(range)));
        if (oldHistory !== 'error') {
          expect(history.map((it) => it.id)).toEqual(
            oldHistory.flatMap((it) => (it._tag === 'Transaction' ? [(it as unknown as { id: string }).id] : [])),
          );
        }
        const upcoming = await settled(upcomingUnspecified(range));
        if (upcoming !== 'error') {
          expect(upcoming.trns.map((it) => toLegacyTransaction(it))).toEqual(
            await old((it) => it.upcomingUnspecifiedLegacy(range)),
          );
          expect([upcoming.income, upcoming.expenses]).toEqual([
            await old((it) => it.calculateUpcomingIncomeUnspecified(range)),
            await old((it) => it.calculateUpcomingExpensesUnspecified(range)),
          ]);
        }
        const overdue = await settled(overdueUnspecified(range));
        if (overdue !== 'error') {
          expect(overdue.trns.map((it) => toLegacyTransaction(it))).toEqual(
            await old((it) => it.overdueUnspecifiedLegacy(range)),
          );
          expect([overdue.income, overdue.expenses]).toEqual([
            await old((it) => it.calculateOverdueIncomeUnspecified(range)),
            await old((it) => it.calculateOverdueExpensesUnspecified(range)),
          ]);
        }
      }
    });
  });
});
