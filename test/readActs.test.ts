/**
 * Domain pass D2b — the read-side Kotlin Acts as plain functions (`@ivy/core/money/{decimal,exchange}`,
 * `features/accounts/logic/balance`, `features/transactions/logic/{history,incomeExpense}`,
 * `features/home/logic/dueTransactions`, `features/categories/logic/categoryIncome`).
 *
 * EQUIVALENCE PHASE: every new function is compared with the old Act (real app runtime, same seeded in-memory
 * database, clock pinned) — money as exact value + scale — and the results are recorded as snapshots.
 */
import { Instant, ZoneOffset } from '@js-joda/core';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runLegacy } from '@ivy/core/legacy';
import { Money } from '@ivy/core/money/decimal';
import { exchange } from '@ivy/core/money/exchange';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { allTimeRange, type ClosedTimeRange, type FromToTimeRange } from '@ivy/core/time/period';
import {
  fromDomainTransaction,
  toDomainAccount,
  toDomainCategory,
  toDomainTransactions,
  toLegacyTransaction,
} from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import * as accountsTable from '@ivy/features/accounts/data/accounts';
import { findAllAccounts } from '@ivy/features/accounts/logic/accounts';
import {
  accountBalance,
  accountIncomeExpense,
  accountsData,
  accountTransactions,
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
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import { toImmutableList } from '@ivy/kotlin/collections';
import { AccountByIdAct } from '@ivy/wallet/domain/action/account/AccountByIdAct';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import {
  CalcTrnsIncomeExpenseAct,
  LegacyCalcTrnsIncomeExpenseAct,
} from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { DueTrnsAct } from '@ivy/wallet/domain/action/transaction/DueTrnsAct';
import { HistoryTrnsAct } from '@ivy/wallet/domain/action/transaction/HistoryTrnsAct';
import { HistoryWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/HistoryWithDateDivsAct';
import {
  LegacyTrnsWithDateDivsAct,
  TrnsWithDateDivsAct,
} from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { OverdueAct } from '@ivy/wallet/domain/action/viewmodel/home/OverdueAct';
import { UpcomingAct } from '@ivy/wallet/domain/action/viewmodel/home/UpcomingAct';
import { CalcIncomeExpenseAct } from '@ivy/wallet/domain/action/wallet/CalcIncomeExpenseAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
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

// ---------------------------------------------------------------- normalization / comparison

/** Money / BigDecimal → "value@scale", js-joda values → ISO text, functions dropped, keys sorted. */
function norm(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof BigDecimal) return `${value.toPlainString()}@${value.scale}`;
  if (value instanceof Money) return `${value.toString()}@${value.scale}`;
  if (Array.isArray(value)) return value.map(norm);
  if (value instanceof Set) return Array.from(value).map(norm);
  if (value instanceof Map) return Array.from(value.entries()).map(norm);
  if (typeof value === 'object') {
    if (Option.isOption(value)) return Option.isSome(value) ? norm(value.value) : null;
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

/** Runs old and new, expects the same outcome, records the new one under `label`. */
async function same(
  record: Record<string, unknown>,
  label: string,
  oldFn: () => Promise<unknown>,
  newFn: () => Promise<unknown>,
): Promise<void> {
  const [o, n] = [await outcome(oldFn), await outcome(newFn)];
  expect(n, label).toEqual(o);
  record[label] = n;
}

async function baseCurrencyOf(set: DataSet): Promise<string> {
  return set.settings[0]?.currency ?? (await getBaseCurrency());
}

/** rows the legacy model can hold (`toBigDecimal` throws on Infinity) */
const finiteAmounts = (it: { amount: number; toAmount: number | null }) =>
  Number.isFinite(it.amount) && (it.toAmount == null || Number.isFinite(it.toAmount));

const rangeName = (r: ClosedTimeRange | null) =>
  r == null ? 'default' : r === MONTH ? 'month' : r === MAY_2022 ? 'may2022' : 'allTime';

describe('read Acts → plain functions (old vs new)', () => {
  beforeAll(async () => {
    setClock({ now: NOW, zone: ZONE });
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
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
              const o = await runLegacy(
                ExchangeAct.Tag.use((a) =>
                  a.invoke(
                    ExchangeAct.Input({
                      data: ExchangeData({
                        baseCurrency,
                        fromCurrency: Option.fromNullishOr(fromCurrency),
                        toCurrency,
                      }),
                      amount: amount == null ? BigDecimal.ZERO : toBigDecimal(amount),
                    }),
                  ),
                ),
              );
              const n = await exchange(
                { baseCurrency, fromCurrency, toCurrency },
                amount == null ? Money.ZERO : Money.of(amount),
              );
              expect(norm(n), `${baseCurrency}/${fromCurrency}/${toCurrency}/${amount}`).toEqual(norm(o));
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
      await same(
        r,
        'AccountsAct',
        () => runLegacy(AccountsAct.Tag.use((a) => a.invoke(undefined))),
        () => accountsTable.findAll(),
      );
      const ids = [...set.accounts.map((it) => it.id), 'missing'];
      for (const id of ids) {
        await same(
          r,
          `AccountByIdAct ${id}`,
          () =>
            runLegacy(
              Effect.provide(
                AccountByIdAct.Tag.use((a) => a.invoke(id)),
                AccountByIdAct.layer,
              ),
            ),
          () => accountsTable.findById(id),
        );
        for (const range of [allTimeRange(), MONTH, MAY_2022]) {
          await same(
            r,
            `AccTrnsAct ${id} ${rangeName(range)}`,
            async () =>
              (await runLegacy(AccTrnsAct.Tag.use((a) => a.invoke(AccTrnsAct.Input({ accountId: id, range }))))).map(
                fromDomainTransaction,
              ),
            () => accountTransactions(id, range),
          );
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('CalcAccBalanceAct, CalcAccIncomeExpenseAct, AccountDataAct', async () => {
      const r: Record<string, unknown> = {};
      const valid = await findAllAccounts();
      for (const account of valid) {
        for (const range of [null, MONTH, MAY_2022]) {
          await same(
            r,
            `CalcAccBalanceAct ${account.id} ${rangeName(range)}`,
            async () =>
              (
                await runLegacy(
                  CalcAccBalanceAct.Tag.use((a) =>
                    a.invoke(CalcAccBalanceAct.Input({ account: toDomainAccount(account), range })),
                  ),
                )
              ).balance,
            () => accountBalance(account.id, range),
          );
          for (const includeTransfersInCalc of [false, true]) {
            await same(
              r,
              `CalcAccIncomeExpenseAct ${account.id} ${rangeName(range)} transfers=${includeTransfersInCalc}`,
              async () =>
                (
                  await runLegacy(
                    CalcAccIncomeExpenseAct.Tag.use((a) =>
                      a.invoke(
                        CalcAccIncomeExpenseAct.Input({
                          account: toDomainAccount(account),
                          range,
                          includeTransfersInCalc,
                        }),
                      ),
                    ),
                  )
                ).incomeExpensePair,
              () => accountIncomeExpense(account.id, range, includeTransfersInCalc),
            );
          }
        }
      }
      for (const baseCurrency of [await baseCurrencyOf(set), 'EUR']) {
        for (const range of [MONTH, MAY_2022]) {
          for (const includeTransfersInCalc of [false, true]) {
            const line = (it: {
              balance: number;
              balanceBaseCurrency: number | null;
              monthlyIncome: number;
              monthlyExpenses: number;
            }) => [it.balance, it.balanceBaseCurrency, it.monthlyIncome, it.monthlyExpenses];
            await same(
              r,
              `AccountDataAct ${baseCurrency} ${rangeName(range)} transfers=${includeTransfersInCalc}`,
              async () =>
                (
                  await runLegacy(
                    AccountDataAct.Tag.use((a) =>
                      a.invoke(
                        AccountDataAct.Input({
                          accounts: toImmutableList(valid.map(toDomainAccount)),
                          baseCurrency,
                          range,
                          includeTransfersInCalc,
                        }),
                      ),
                    ),
                  )
                ).map((it) => [it.account.id.value, ...line(it)]),
              async () =>
                (await accountsData(valid, baseCurrency, range, includeTransfersInCalc)).map((it) => [
                  it.account.id,
                  ...line(it),
                ]),
            );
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
        await same(
          r,
          `CalcWalletBalanceAct ${JSON.stringify({ ...input, range: rangeName(input.range ?? null) })}`,
          () => runLegacy(CalcWalletBalanceAct.Tag.use((a) => a.invoke(CalcWalletBalanceAct.Input(input)))),
          () => walletBalance(input),
        );
      }
      const accounts = await accountsTable.findAll();
      for (const baseCurrency of [base, 'EUR']) {
        for (const range of [MONTH, MAY_2022, allTimeRange()]) {
          await same(
            r,
            `CalcIncomeExpenseAct ${baseCurrency} ${rangeName(range)}`,
            () =>
              runLegacy(
                CalcIncomeExpenseAct.Tag.use((a) =>
                  a.invoke(CalcIncomeExpenseAct.Input({ baseCurrency, accounts, range })),
                ),
              ),
            () => walletIncomeExpense(accounts, baseCurrency, range),
          );
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('CalcTrnsIncomeExpenseAct (+ Legacy), LegacyCategoryIncomeWithAccountFiltersAct', async () => {
      const r: Record<string, unknown> = {};
      const base = await baseCurrencyOf(set);
      const rows = await findAllTransactions();
      const domain = await toDomainTransactions(rows, await allTransactionTagIds());
      const rawRows = (await transactionsTable.findAll()).filter(finiteAmounts);
      const legacy = rawRows.map((it) => toLegacyTransaction(it));
      const all = await accountsTable.findAll();
      const accountLists = { all, firstTwo: all.slice(0, 2), none: [] as typeof all };
      for (const baseCurrency of [base, 'EUR']) {
        for (const [name, accounts] of Object.entries(accountLists)) {
          await same(
            r,
            `CalcTrnsIncomeExpenseAct ${baseCurrency} ${name}`,
            () =>
              runLegacy(
                CalcTrnsIncomeExpenseAct.Tag.use((a) =>
                  a.invoke(CalcTrnsIncomeExpenseAct.Input({ transactions: domain, accounts, baseCurrency })),
                ),
              ),
            () => calcTrnsIncomeExpense(rows, accounts, baseCurrency),
          );
          await same(
            r,
            `LegacyCalcTrnsIncomeExpenseAct ${baseCurrency} ${name}`,
            () =>
              runLegacy(
                LegacyCalcTrnsIncomeExpenseAct.Tag.use((a) =>
                  a.invoke(LegacyCalcTrnsIncomeExpenseAct.Input({ transactions: legacy, accounts, baseCurrency })),
                ),
              ),
            () => legacyCalcTrnsIncomeExpense(legacy, accounts, baseCurrency),
          );
          for (const category of [...(await findAllCategories()), null]) {
            await same(
              r,
              `LegacyCategoryIncomeWithAccountFiltersAct ${baseCurrency} ${name} ${category?.id ?? 'unspecified'}`,
              () =>
                runLegacy(
                  LegacyCategoryIncomeWithAccountFiltersAct.Tag.use((a) =>
                    a.invoke(
                      LegacyCategoryIncomeWithAccountFiltersAct.Input({
                        transactions: legacy,
                        accountFilterList: accounts,
                        category: category != null ? toDomainCategory(category) : null,
                        baseCurrency,
                      }),
                    ),
                  ),
                ),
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
        await same(
          r,
          `DueTrnsAct ${rangeName(range)}`,
          async () =>
            (
              await runLegacy(
                Effect.provide(
                  DueTrnsAct.Tag.use((a) => a.invoke(range)),
                  DueTrnsAct.layer,
                ),
              )
            ).map(fromDomainTransaction),
          () => findDueBetween(range.from, range.to),
        );
        await same(
          r,
          `HistoryTrnsAct ${rangeName(range)}`,
          async () =>
            (await runLegacy(HistoryTrnsAct.Tag.use((a) => a.invoke(range)))).map((it) => ({
              row: fromDomainTransaction(it),
              tags: it.tags.map((tag) => tag.value),
            })),
          async () => {
            const rows = await findTransactionsBetween(range.from, range.to);
            const tags = await transactionTagIds(rows.map((it) => it.id));
            return rows.map((row) => ({ row, tags: tags.get(row.id) ?? [] }));
          },
        );
      }
      const ranges: FromToTimeRange[] = [
        { from: null, to: null },
        { from: MAY_2022.from, to: MAY_2022.to },
        { from: MONTH.from, to: null },
      ];
      const allIds = new Set(set.accounts.map((it) => it.id));
      for (const [i, range] of ranges.entries()) {
        for (const [name, ids] of Object.entries({ all: allIds, usd: new Set(['usd']), none: new Set<string>() })) {
          await same(
            r,
            `TrnsWithRangeAndAccFiltersAct ${i} ${name}`,
            () =>
              runLegacy(
                TrnsWithRangeAndAccFiltersAct.Tag.use((a) =>
                  a.invoke(TrnsWithRangeAndAccFiltersAct.Input({ range, accountIdFilterSet: ids })),
                ),
              ),
            () => transactionsOfAccounts(range, ids),
          );
        }
      }
      expect(r).toMatchSnapshot();
    });

    it('HistoryWithDateDivsAct, TrnsWithDateDivsAct, LegacyTrnsWithDateDivsAct', async () => {
      const r: Record<string, unknown> = {};
      for (const baseCurrency of [await baseCurrencyOf(set), 'EUR']) {
        for (const range of [allTimeRange(), MONTH, MAY_2022]) {
          await same(
            r,
            `HistoryWithDateDivsAct ${baseCurrency} ${rangeName(range)}`,
            () =>
              runLegacy(
                HistoryWithDateDivsAct.Tag.use((a) => a.invoke(HistoryWithDateDivsAct.Input({ range, baseCurrency }))),
              ),
            () => historyWithDateDividers(range, baseCurrency),
          );
        }
        const rows = await findAllTransactions();
        const tagIds = await allTransactionTagIds();
        await same(
          r,
          `TrnsWithDateDivsAct ${baseCurrency}`,
          async () => {
            const transactions = await toDomainTransactions(rows, tagIds);
            return runLegacy(
              TrnsWithDateDivsAct.Tag.use((a) => a.invoke(TrnsWithDateDivsAct.Input({ baseCurrency, transactions }))),
            );
          },
          () => withDateDividers(rows, baseCurrency, tagIds),
        );
        const legacy = (await transactionsTable.findAll()).filter(finiteAmounts).map((it) => toLegacyTransaction(it));
        await same(
          r,
          `LegacyTrnsWithDateDivsAct ${baseCurrency}`,
          () =>
            runLegacy(
              LegacyTrnsWithDateDivsAct.Tag.use((a) =>
                a.invoke(LegacyTrnsWithDateDivsAct.Input({ baseCurrency, transactions: legacy })),
              ),
            ),
          () => legacyWithDateDividers(legacy, baseCurrency),
        );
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
          await same(
            r,
            `UpcomingAct ${baseCurrency} ${range.from}..${range.to}`,
            async () => {
              const o = await runLegacy(
                UpcomingAct.Tag.use((a) => a.invoke(UpcomingAct.Input({ range, baseCurrency }))),
              );
              return {
                income: o.upcoming.income,
                expense: o.upcoming.expense,
                trns: o.upcomingTrns.map(fromDomainTransaction),
              };
            },
            () => upcomingTransactions(range, baseCurrency),
          );
          await same(
            r,
            `OverdueAct ${baseCurrency} ..${range.to}`,
            async () => {
              const o = await runLegacy(
                OverdueAct.Tag.use((a) => a.invoke(OverdueAct.Input({ toRange: range.to, baseCurrency }))),
              );
              return {
                income: o.overdue.income,
                expense: o.overdue.expense,
                trns: o.overdueTrns.map(fromDomainTransaction),
              };
            },
            () => overdueTransactions(range.to, baseCurrency),
          );
        }
      }
      expect(r).toMatchSnapshot();
    });
  });
});
