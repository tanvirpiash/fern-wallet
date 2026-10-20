/**
 * Golden test of the account / category detail screen data on the planned-and-loans data set: every mode (account,
 * category with / without account filter, a category of a Reports list — incl. a list that leaves nothing for the
 * category, account transfers, unspecified) × several periods, serialized exactly (amounts, `BigDecimal`s, dates,
 * history order, planned sections).
 *
 * The golden file `test/resources/transactionsScreen/golden.json` was recorded from the code before the domain pass
 * D3 (legacy `WalletAccountLogic` / `WalletCategoryLogic` through the app runtime), on the day "now" is pinned to (the
 * old upcoming / overdue filter read the system date). `UPDATE_GOLDEN=1` rewrites it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { plannedAndLoans, seed } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { TimePeriod } from '@ivy/core/time/period';
import { toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { BigDecimal } from '@ivy/java/math';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { findAll as findAllTransactionRows, TransactionType } from '../data/transactions';
import { loadTransactionsScreen, type TransactionsTarget } from './loadTransactionsScreen';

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

/** Stable text of the screen data: `BigDecimal`s with their scale, dates as ISO text. */
function serialize(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, v: unknown) => (v instanceof BigDecimal ? `BigDecimal(${v.toString()})` : v)),
  );
}

describe('loadTransactionsScreen (golden)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
    await seed(SET);
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  it('every mode × period equals the recorded output', async () => {
    const rows = await findAllTransactionRows();
    const reportList = rows.map((it) => toLegacyTransaction(it));
    const otherCategoryOnly = rows
      .filter((it) => it.type === TransactionType.INCOME && it.categoryId == null)
      .map((it) => toLegacyTransaction({ ...it, categoryId: 'car' }));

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
