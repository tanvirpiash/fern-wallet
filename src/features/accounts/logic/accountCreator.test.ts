/**
 * Characterization of the account functions (Kotlin `AccountCreator` / `WalletAccountLogic`): the rows
 * `createAccount` / `editAccount` add and remove (pinned "now", sequential ids), every account's balance and its
 * upcoming / overdue planned payments of several ranges.
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file ran the old units (real app runtime) and the new
 * functions on identical copies of the same 6 data sets and compared the returned values and every table row
 * exactly — all equal; the snapshots were recorded from the unchanged new functions right after. (The old upcoming /
 * overdue filter read today's date from the system clock, so that run pinned "now" to the day it ran, 2026-10-20.)
 */
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import {
  DATA_SETS,
  MULTI_CURRENCY,
  NO_SETTINGS,
  plannedAndLoans,
  seed,
  type DataSet,
} from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, tableChanges } from '../../../../test/tableDump';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { resetClock, setClock } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/accounts';
import type { Account } from '../data/accounts';
import { createAccount, editAccount, type CreateAccountData } from './accountCreator';
import { accountOverdue, accountUpcoming, calculateAccountBalance } from './walletAccount';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const NOW = Instant.parse('2026-10-20T15:00:00Z');
const PLANNED = plannedAndLoans(NOW);
const EMPTY: DataSet = {
  ...NO_SETTINGS,
  name: 'empty',
  settings: MULTI_CURRENCY.settings,
  accounts: [],
  transactions: [],
};
const SETS: readonly DataSet[] = [...DATA_SETS, PLANNED, EMPTY];

const days = (n: number) => NOW.plusSeconds(n * 86_400);
const RANGES: readonly FromToTimeRange[] = [
  { from: days(-30), to: days(30) },
  { from: null, to: null },
  { from: days(1), to: days(60) },
  { from: days(-60), to: days(-1) },
];

/** Seeds `set`, runs `f` (ids from 1): its error (if any) and the rows it added / removed. */
async function runOn(set: DataSet, f: () => Promise<void>) {
  await seed(set);
  const before = await dumpTables();
  resetUuids();
  const error = await f().then(
    () => undefined,
    (e: unknown) => String(e),
  );
  return { error, changes: tableChanges(before, await dumpTables()) };
}

const CREATE: readonly CreateAccountData[] = [
  { name: ' Wallet ', currency: 'eur', color: 0xff00ff00 | 0, icon: ' Cash ', balance: 12.5, includeBalance: true },
  { name: 'Zero', currency: 'USD', color: -1, icon: null, balance: 0, includeBalance: false },
  { name: 'Debt', currency: 'GBP', color: 0x7f102030, icon: 'two words', balance: -7.25, includeBalance: true },
  { name: 'Tiny', currency: 'JPY', color: 0, icon: 'x', balance: 0.1 + 0.2, includeBalance: true },
  { name: '   ', currency: 'USD', color: 0, icon: null, balance: 5, includeBalance: true },
  { name: 'No currency', currency: '  ', color: 0, icon: null, balance: 5, includeBalance: true },
];

const ids = (list: readonly { readonly id: string }[]) => list.map((it) => it.id).join(',');

describe('accounts (Kotlin AccountCreator / WalletAccountLogic)', () => {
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
    it('createAccount (account row + balance adjustment)', async () => {
      const results: Record<string, unknown> = {};
      for (const data of CREATE) results[data.name] = await runOn(set, () => createAccount(data));
      expect(results).toMatchSnapshot();
    });

    it('editAccount (normalized row + adjustment to the new balance) of every account', async () => {
      await seed(set);
      const rows: Account[] = await table.findAll();
      const edits: Account[] = rows.flatMap((it) => [
        it,
        { ...it, name: ' Renamed ', currency: 'usd', icon: ' Bank ', includeInBalance: !it.includeInBalance },
      ]);
      const results: Record<string, unknown> = {};
      for (const [index, account] of [...edits, ...set.accounts.filter((it) => it.isDeleted)].entries()) {
        for (const newBalance of [0, 123.45, -10]) {
          results[`${index} ${account.id} → ${newBalance}`] = await runOn(set, () => editAccount(account, newBalance));
        }
      }
      expect(results).toMatchSnapshot();
    });

    it('calculateAccountBalance, upcoming / overdue of every account', async () => {
      await seed(set);
      const lines: string[] = [];
      for (const account of set.accounts) {
        const balance = await calculateAccountBalance(account).then(String, () => 'error');
        lines.push(`${account.id}: balance ${balance}`);
        for (const [index, range] of RANGES.entries()) {
          const upcoming = await accountUpcoming(account.id, range);
          const overdue = await accountOverdue(account.id, range);
          lines.push(
            `  range ${index}: upcoming [${ids(upcoming.trns)}] +${upcoming.income} -${upcoming.expenses}` +
              ` / overdue [${ids(overdue.trns)}] +${overdue.income} -${overdue.expenses}`,
          );
        }
      }
      expect(lines).toMatchSnapshot();
    });
  });
});
