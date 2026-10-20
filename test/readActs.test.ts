/**
 * Characterization of the read-side Kotlin Acts ported to plain functions (domain pass D2b):
 * `@ivy/core/money/{decimal,exchange}`, `features/accounts/logic/balance`,
 * `features/transactions/logic/{history,incomeExpense}`, `features/home/logic/dueTransactions`,
 * `features/categories/logic/categoryIncome` — on 5 data sets (`test/repositoryDataSets.ts`), clock pinned.
 *
 * Equivalence evidence: in commit "D2b (1/3)" this file ran every old Act (real app runtime, same seeded in-memory
 * database) next to its new function and required identical results (money as exact value + scale, thrown errors by
 * message); the snapshots were recorded then and are unchanged since. Money is snapshotted as "value@scale".
 * The labels keep the Kotlin Act names.
 */
import { Instant, ZoneOffset } from '@js-joda/core';
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runLegacy } from '@ivy/core/legacy';
import { Money } from '@ivy/core/money/decimal';
import { exchange } from '@ivy/core/money/exchange';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { allTimeRange, type ClosedTimeRange, type FromToTimeRange } from '@ivy/core/time/period';
import { toDomainAccount, toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import * as accountsTable from '@ivy/features/accounts/data/accounts';
import { findAllAccounts } from '@ivy/features/accounts/logic/accounts';
import {
  accountBalance,
  accountIncomeExpense,
  accountsData,
  accountTransactions,
  type AccountData,
  walletBalance,
  walletIncomeExpense,
  type WalletBalanceInput,
} from '@ivy/features/accounts/logic/balance';
import { categoryIncomeWithAccountFilters } from '@ivy/features/categories/logic/categoryIncome';
import { findAllCategories } from '@ivy/features/categories/logic/categories';
import { overdueTransactions, upcomingTransactions } from '@ivy/features/home/logic/dueTransactions';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import * as transactionsTable from '@ivy/features/transactions/data/transactions';
import {
  historyWithDateDividers,
  legacyWithDateDividers,
  transactionsOfAccounts,
  withDateDividers,
} from '@ivy/features/transactions/logic/history';
import { calcTrnsIncomeExpense, legacyCalcTrnsIncomeExpense } from '@ivy/features/transactions/logic/incomeExpense';
import {
  allTransactionTagIds,
  findAllTransactions,
  findDueBetween,
  findTransactionsBetween,
  transactionTagIds,
} from '@ivy/features/transactions/logic/transactionRules';
import { BigDecimal } from '@ivy/java/math';
import { toImmutableList } from '@ivy/kotlin/collections';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from './room/InMemoryRoom';
import { READ_ACT_DATA_SETS, seed, type DataSet } from './repositoryDataSets';

const NOW = Instant.parse('2024-03-20T15:00:00Z');
const ZONE = ZoneOffset.ofHours(-5);

/** the current month with start day 15 (device zone UTC−5) */
const MONTH: ClosedTimeRange = {
  from: Instant.parse('2024-03-15T05:00:00Z'),
  to: Instant.parse('2024-04-15T04:59:59.999Z'),
};
const MAY_2022: ClosedTimeRange = {
  from: Instant.parse('2022-05-01T00:00:00Z'),
  to: Instant.parse('2022-05-31T23:59:59Z'),
};

// ---------------------------------------------------------------- normalization

/** Money / BigDecimal → "value@scale", js-joda values → ISO text, functions dropped, keys sorted. */
function norm(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof BigDecimal) return `${value.toPlainString()}@${value.scale}`;
  if (value instanceof Money) return `${value.toString()}@${value.scale}`;
  if (Array.isArray(value)) return value.map(norm);
  if (value instanceof Set) return Array.from(value).map(norm);
  if (value instanceof Map) return Array.from(value.entries()).map(norm);
  if (typeof value === 'object') {
    if (value.constructor !== Object) return String(value);
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => typeof (value as Record<string, unknown>)[key] !== 'function')
        .map((key) => [key, norm((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}

async function outcome(f: () => Promise<unknown>): Promise<unknown> {
  try {
    return { ok: norm(await f()) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Records the outcome (value or thrown message) of `f` under `label`. */
async function rec(record: Record<string, unknown>, label: string, f: () => Promise<unknown>): Promise<void> {
  record[label] = await outcome(f);
}

async function baseCurrencyOf(set: DataSet): Promise<string> {
  return set.settings[0]?.currency ?? (await getBaseCurrency());
}

/** rows the legacy model can hold (`toBigDecimal` throws on Infinity) */
const finiteAmounts = (it: { amount: number; toAmount: number | null }) =>
  Number.isFinite(it.amount) && (it.toAmount == null || Number.isFinite(it.toAmount));

const rangeName = (r: ClosedTimeRange | null) =>
  r == null ? 'default' : r === MONTH ? 'month' : r === MAY_2022 ? 'may2022' : 'allTime';

describe('read Acts → plain functions', () => {
  beforeAll(async () => {
    setClock({ now: NOW, zone: ZONE });
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(component(AccountDataAct));
  });
  afterAll(() => {
    resetClock();
    return closeInMemoryDatabase();
  });

  describe.each(READ_ACT_DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('ExchangeAct → exchange', async () => {
      const lines: string[] = [];
      const amounts = [null, 0, 10, 0.1 + 0.2, 1.5e-5, 12345678.9, 1e21, -3.7, 1 / 3];
      const codes = ['USD', 'EUR', 'GBP', 'JPY', 'jpy', 'CHF', 'BGN', ' gbp ', '', null];
      for (const baseCurrency of [await baseCurrencyOf(set), 'USD', 'EUR', ' usd', '', 'BGN']) {
        for (const fromCurrency of codes) {
          for (const toCurrency of [undefined, 'USD', 'EUR', 'jpy', '']) {
            const results: string[] = [];
            for (const amount of amounts) {
              const n = await exchange(
                { baseCurrency, fromCurrency, toCurrency },
                amount == null ? Money.ZERO : Money.of(amount),
              );
              results.push(String(norm(n)));
            }
            lines.push(`${JSON.stringify([baseCurrency, fromCurrency, toCurrency ?? '(base)'])}: ${results.join(' ')}`);
          }
        }
      }
      expect(lines).toMatchSnapshot();
    });

    it('accounts: AccountsAct, AccountByIdAct, AccTrnsAct', async () => {
      const r: Record<string, unknown> = {};
      await rec(r, 'AccountsAct', () => accountsTable.findAll());
      for (const id of [...set.accounts.map((it) => it.id), 'missing']) {
        await rec(r, `AccountByIdAct ${id}`, () => accountsTable.findById(id));
        for (const range of [allTimeRange(), MONTH, MAY_2022]) {
          await rec(r, `AccTrnsAct ${id} ${rangeName(range)}`, () => accountTransactions(id, range));
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('CalcAccBalanceAct, CalcAccIncomeExpenseAct, AccountDataAct', async () => {
      const r: Record<string, unknown> = {};
      const valid = await findAllAccounts();
      for (const account of valid) {
        for (const range of [null, MONTH, MAY_2022]) {
          await rec(r, `CalcAccBalanceAct ${account.id} ${rangeName(range)}`, () => accountBalance(account.id, range));
          for (const includeTransfersInCalc of [false, true]) {
            await rec(
              r,
              `CalcAccIncomeExpenseAct ${account.id} ${rangeName(range)} transfers=${includeTransfersInCalc}`,
              () => accountIncomeExpense(account.id, range, includeTransfersInCalc),
            );
          }
        }
      }
      for (const baseCurrency of [await baseCurrencyOf(set), 'EUR']) {
        for (const range of [MONTH, MAY_2022]) {
          for (const includeTransfersInCalc of [false, true]) {
            const label = `AccountDataAct ${baseCurrency} ${rangeName(range)} transfers=${includeTransfersInCalc}`;
            const data = await accountsData(valid, baseCurrency, range, includeTransfersInCalc);
            await rec(r, label, async () =>
              data.map((it) => [
                it.account.id,
                it.balance,
                it.balanceBaseCurrency,
                it.monthlyIncome,
                it.monthlyExpenses,
              ]),
            );
            // the adapter WalletAccountLogic still uses: the same numbers, the input's domain accounts
            const accounts = toImmutableList(valid.map(toDomainAccount));
            const adapted = await runLegacy(
              Effect.provide(
                AccountDataAct.Tag.use((a) =>
                  a.invoke(AccountDataAct.Input({ accounts, baseCurrency, range, includeTransfersInCalc })),
                ),
                AccountDataAct.layer,
              ),
            );
            expect(adapted.map((it) => it.account)).toEqual(accounts);
            const numbers = (it: Omit<AccountData, 'account'>) => [
              it.balance,
              it.balanceBaseCurrency,
              it.monthlyIncome,
              it.monthlyExpenses,
            ];
            expect(adapted.map(numbers)).toEqual(data.map(numbers));
          }
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('CalcWalletBalanceAct, CalcIncomeExpenseAct', async () => {
      const r: Record<string, unknown> = {};
      const base = await baseCurrencyOf(set);
      const inputs: WalletBalanceInput[] = [
        { baseCurrency: base },
        { baseCurrency: base, withExcluded: true },
        { baseCurrency: base, balanceCurrency: 'EUR' },
        { baseCurrency: base, range: MONTH },
        { baseCurrency: 'EUR', withExcluded: true, range: MAY_2022 },
      ];
      for (const input of inputs) {
        await rec(
          r,
          `CalcWalletBalanceAct ${JSON.stringify({ ...input, range: rangeName(input.range ?? null) })}`,
          () => walletBalance(input),
        );
      }
      const accounts = await accountsTable.findAll();
      for (const baseCurrency of [base, 'EUR']) {
        for (const range of [MONTH, MAY_2022, allTimeRange()]) {
          await rec(r, `CalcIncomeExpenseAct ${baseCurrency} ${rangeName(range)}`, () =>
            walletIncomeExpense(accounts, baseCurrency, range),
          );
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('CalcTrnsIncomeExpenseAct (+ Legacy), LegacyCategoryIncomeWithAccountFiltersAct', async () => {
      const r: Record<string, unknown> = {};
      const base = await baseCurrencyOf(set);
      const rows = await findAllTransactions();
      const legacy = (await transactionsTable.findAll()).filter(finiteAmounts).map((it) => toLegacyTransaction(it));
      const all = await accountsTable.findAll();
      const accountLists = { all, firstTwo: all.slice(0, 2), none: [] as typeof all };
      for (const baseCurrency of [base, 'EUR']) {
        for (const [name, accounts] of Object.entries(accountLists)) {
          await rec(r, `CalcTrnsIncomeExpenseAct ${baseCurrency} ${name}`, () =>
            calcTrnsIncomeExpense(rows, accounts, baseCurrency),
          );
          await rec(r, `LegacyCalcTrnsIncomeExpenseAct ${baseCurrency} ${name}`, () =>
            legacyCalcTrnsIncomeExpense(legacy, accounts, baseCurrency),
          );
          for (const category of [...(await findAllCategories()), null]) {
            await rec(
              r,
              `LegacyCategoryIncomeWithAccountFiltersAct ${baseCurrency} ${name} ${category?.id ?? 'unspecified'}`,
              () => categoryIncomeWithAccountFilters(legacy, accounts, category?.id ?? null, baseCurrency),
            );
          }
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('DueTrnsAct, HistoryTrnsAct, TrnsWithRangeAndAccFiltersAct', async () => {
      const r: Record<string, unknown> = {};
      for (const range of [allTimeRange(), MONTH, MAY_2022]) {
        await rec(r, `DueTrnsAct ${rangeName(range)}`, () => findDueBetween(range.from, range.to));
        await rec(r, `HistoryTrnsAct ${rangeName(range)}`, async () => {
          const rows = await findTransactionsBetween(range.from, range.to);
          const tags = await transactionTagIds(rows.map((it) => it.id));
          return rows.map((row) => ({ row, tags: tags.get(row.id) ?? [] }));
        });
      }
      const ranges: FromToTimeRange[] = [
        { from: null, to: null },
        { from: MAY_2022.from, to: MAY_2022.to },
        { from: MONTH.from, to: null },
      ];
      const allIds = new Set(set.accounts.map((it) => it.id));
      for (const [i, range] of ranges.entries()) {
        for (const [name, ids] of Object.entries({ all: allIds, usd: new Set(['usd']), none: new Set<string>() })) {
          await rec(r, `TrnsWithRangeAndAccFiltersAct ${i} ${name}`, () => transactionsOfAccounts(range, ids));
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('HistoryWithDateDivsAct, TrnsWithDateDivsAct, LegacyTrnsWithDateDivsAct', async () => {
      const r: Record<string, unknown> = {};
      for (const baseCurrency of [await baseCurrencyOf(set), 'EUR']) {
        for (const range of [allTimeRange(), MONTH, MAY_2022]) {
          await rec(r, `HistoryWithDateDivsAct ${baseCurrency} ${rangeName(range)}`, () =>
            historyWithDateDividers(range, baseCurrency),
          );
        }
        const rows = await findAllTransactions();
        const tagIds = await allTransactionTagIds();
        await rec(r, `TrnsWithDateDivsAct ${baseCurrency}`, () => withDateDividers(rows, baseCurrency, tagIds));
        const legacy = (await transactionsTable.findAll()).filter(finiteAmounts).map((it) => toLegacyTransaction(it));
        await rec(r, `LegacyTrnsWithDateDivsAct ${baseCurrency}`, () => legacyWithDateDividers(legacy, baseCurrency));
      }
      expect(r).toMatchSnapshot();
    });

    it('UpcomingAct, OverdueAct', async () => {
      const r: Record<string, unknown> = {};
      for (const baseCurrency of [await baseCurrencyOf(set), 'EUR']) {
        for (const range of [
          allTimeRange(),
          MONTH,
          MAY_2022,
          { from: MONTH.from, to: Instant.parse('2030-12-31T00:00:00Z') },
        ]) {
          await rec(r, `UpcomingAct ${baseCurrency} ${range.from}..${range.to}`, () =>
            upcomingTransactions(range, baseCurrency),
          );
          await rec(r, `OverdueAct ${baseCurrency} ..${range.to}`, () => overdueTransactions(range.to, baseCurrency));
        }
      }
      expect(r).toMatchSnapshot();
    });
  });
});
