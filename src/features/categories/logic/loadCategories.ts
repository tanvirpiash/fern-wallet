/**
 * Loads the Categories screen data (Kotlin `CategoriesViewModel.initialise` + `loadCategories`): every category with
 * its income/expenses in the current month (start day from the app context), over all accounts, in the base currency.
 * The month range and the category stats are the shared legacy Acts (bridged until the domain pass ports them).
 */
import * as Effect from 'effect/Effect';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { findAll as findAllAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import { getBaseCurrency } from '@ivy/features/settings/data/settings';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { findAll as findAllCategories } from '../data/categories';
import { domainCategories, type CategoryData, type DomainCategory } from './categoryList';

export interface CategoriesWithStats {
  readonly baseCurrency: string;
  /** in `orderNum` order */
  readonly categories: readonly CategoryData[];
}

export async function loadCategoriesWithStats(): Promise<CategoriesWithStats> {
  const [rows, accounts, baseCurrency] = await Promise.all([findAllCategories(), findAllAccounts(), getBaseCurrency()]);
  const categories = await runLegacy(monthlyStats(domainCategories(rows), accounts, baseCurrency));
  return { baseCurrency, categories };
}

function monthlyStats(categories: readonly DomainCategory[], accounts: readonly Account[], baseCurrency: string) {
  return Effect.gen(function* () {
    const ivyContext = yield* IvyWalletCtx.Tag;
    const timeConverter = yield* TimeConverter.Tag;
    const timeProvider = yield* TimeProvider.Tag;
    const trnsWithRangeAndAccFiltersAct = yield* TrnsWithRangeAndAccFiltersAct.Tag;
    const categoryIncomeWithAccountFiltersAct = yield* LegacyCategoryIncomeWithAccountFiltersAct.Tag;

    const startDayOfMonth = ivyContext.startDayOfMonth;
    // this must be monthly
    const range = toRange(TimePeriod.currentMonth(startDayOfMonth), startDayOfMonth, timeConverter, timeProvider);
    const transactions = yield* trnsWithRangeAndAccFiltersAct.invoke(
      TrnsWithRangeAndAccFiltersAct.Input({ range, accountIdFilterSet: new Set(accounts.map((it) => it.id)) }),
    );

    return yield* Effect.forEach(
      categories,
      (category) =>
        Effect.map(
          categoryIncomeWithAccountFiltersAct.invoke(
            LegacyCategoryIncomeWithAccountFiltersAct.Input({
              transactions,
              accountFilterList: accounts,
              category,
              baseCurrency,
            }),
          ),
          ({ income, expense }): CategoryData => ({
            category,
            monthlyBalance: income.minus(expense).toDouble(),
            monthlyIncome: income.toDouble(),
            monthlyExpenses: expense.toDouble(),
          }),
        ),
      { concurrency: 'unbounded' },
    );
  });
}
