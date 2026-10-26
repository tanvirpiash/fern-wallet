/**
 * Golden test of the account / category detail screen data on the planned-and-loans data set: every mode (account,
 * category with / without account filter, a category of a Reports list — incl. a list that leaves nothing for the
 * category, account transfers, unspecified) × several periods, serialized exactly (amounts, dates, history order,
 * planned sections).
 *
 * The golden file `test/resources/transactionsScreen/golden.json` was recorded from the code before the domain pass
 * D3 (legacy `WalletAccountLogic` / `WalletCategoryLogic` through the app runtime), on the day "now" is pinned to (the
 * old upcoming / overdue filter read the system date). `UPDATE_GOLDEN=1` rewrites it.
 *
 * Re-recorded 2026-10-25: amounts converted to the base currency divide with 34 significant digits
 * (`Money.divPrecise`; Kotlin's `/` kept the amount's scale: 45.45 showed as 45.50) — only converted values changed.
 * Re-recorded again 2026-10-25: currency codes are normalized in conversions (" gbp " finds the GBP rates) — only
 * amounts of accounts with such codes changed.
 * Re-recorded 2026-10-25 (user decision "missing exchange rate"): an amount without an exchange rate is left out of
 * the totals / day totals instead of counted 1:1, and the data lists the currencies left out (`missingCurrencies`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { plannedAndLoans, seed } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { resetClock, setClock } from '@fern/core/time/clock';
import { TimePeriod } from '@fern/core/time/period';
import { findAll as findAllTransactionRows, TransactionType } from '../data/transactions';
import { loadTransactionsScreen, type TransactionsTarget } from './loadTransactionsScreen';
import { transactionItem } from './transactionItem';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const GOLDEN = path.resolve(import.meta.dirname, '../../../../test/resources/transactionsScreen/golden.json');
const NOW = Instant.parse('2026-10-20T15:00:00Z');
const SET = plannedAndLoans(NOW);
const days = (n: number) => NOW.plusSeconds(n * 86_400);

const PERIODS: Record<string, TimePeriod> = {
  around: TimePeriod({ fromToRange: { from: days(-30), to: days(30) } }),
  allTime: TimePeriod({ fromToRange: { from: null, to: null } }),
  future: TimePeriod({ fromToRange: { from: days(1), to: days(60) } }),
  past: TimePeriod({ fromToRange: { from: days(-60), to: days(-1) } }),
};

const target = (p: Partial<TransactionsTarget>): TransactionsTarget => ({
  accountId: null,
  categoryId: null,
  unspecifiedCategory: false,
  accountIdFilterList: [],
  transactions: [],
  ...p,
});

/** Stable text of the screen data: dates as ISO text. */
function serialize(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

describe('loadTransactionsScreen (golden)', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
    await seed(SET);
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  it('every mode × period equals the recorded output', async () => {
    const rows = await findAllTransactionRows();
    const reportList = rows.map((it) => transactionItem(it));
    const otherCategoryOnly = rows
      .filter((it) => it.type === TransactionType.INCOME && it.categoryId == null)
      .map((it) => transactionItem({ ...it, categoryId: 'car' }));

    const targets: Record<string, TransactionsTarget> = {};
    for (const account of SET.accounts) targets[`account ${account.id}`] = target({ accountId: account.id });
    for (const categoryId of ['food', 'loans', 'car', 'missing']) {
      targets[`category ${categoryId}`] = target({ categoryId });
    }
    targets['category food [usd]'] = target({ categoryId: 'food', accountIdFilterList: ['usd'] });
    targets['category food [eur, gbp]'] = target({ categoryId: 'food', accountIdFilterList: ['eur', 'gbp'] });
    targets['report list food'] = target({ categoryId: 'food', transactions: reportList });
    targets['report list food [usd]'] = target({
      categoryId: 'food',
      transactions: reportList,
      accountIdFilterList: ['usd'],
    });
    targets['report list without food'] = target({ categoryId: 'food', transactions: otherCategoryOnly });
    targets['account transfers [usd]'] = target({
      unspecifiedCategory: true,
      transactions: reportList,
      accountIdFilterList: ['usd'],
    });
    targets['account transfers [eur, gbp]'] = target({
      unspecifiedCategory: true,
      transactions: reportList,
      accountIdFilterList: ['eur', 'gbp'],
    });
    targets.unspecified = target({ unspecifiedCategory: true });

    const actual: Record<string, unknown> = {};
    for (const [name, t] of Object.entries(targets)) {
      for (const [periodName, period] of Object.entries(PERIODS)) {
        resetUuids();
        actual[`${name} / ${periodName}`] = await loadTransactionsScreen(t, period, 1).then(
          serialize,
          (e: unknown) => ({
            error: String(e),
          }),
        );
      }
    }

    if (process.env.UPDATE_GOLDEN === '1' || !fs.existsSync(GOLDEN)) {
      fs.mkdirSync(path.dirname(GOLDEN), { recursive: true });
      fs.writeFileSync(GOLDEN, `${JSON.stringify(actual, null, 1)}\n`);
    }
    expect(actual).toEqual(JSON.parse(fs.readFileSync(GOLDEN, 'utf8')));
  });
});
