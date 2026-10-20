/**
 * Equivalence of the account functions with Kotlin `AccountCreator` / `WalletAccountLogic` (old units through the
 * real app runtime): writers run on identical copies of the data set and the tables are compared exactly (same
 * "now", same generated ids); reads are compared value by value.
 *
 * NOTE: the old `filterUpcoming` / `filterOverdue` read today's date from the system clock, so the equivalence run
 * pinned "now" to the day it ran (2026-10-20; the planned data set is built around it).
 */
import * as Effect from 'effect/Effect';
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
import { dumpTables, type TableDump } from '../../../../test/tableDump';
import { Color } from '@ivy/compose/ui/graphics';
import { runLegacy } from '@ivy/core/legacy';
import { resetClock, setClock } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { fromDomainTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import { CreateAccountData as OldCreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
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

interface Run<T> {
  readonly value?: T;
  readonly error?: string;
  readonly tables: TableDump;
}

async function runOn<T>(set: DataSet, f: () => Promise<T>): Promise<Run<T>> {
  await seed(set);
  resetUuids();
  try {
    const value = await f();
    return { value, tables: await dumpTables() };
  } catch (e) {
    return { error: String(e), tables: await dumpTables() };
  }
}

const accountLogic = <A>(f: (logic: WalletAccountLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(WalletAccountLogic.Tag.use(f));

const CREATE: readonly CreateAccountData[] = [
  { name: ' Wallet ', currency: 'eur', color: 0xff00ff00 | 0, icon: ' Cash ', balance: 12.5, includeBalance: true },
  { name: 'Zero', currency: 'USD', color: -1, icon: null, balance: 0, includeBalance: false },
  { name: 'Debt', currency: 'GBP', color: 0x7f102030, icon: 'two words', balance: -7.25, includeBalance: true },
  { name: 'Tiny', currency: 'JPY', color: 0, icon: 'x', balance: 0.1 + 0.2, includeBalance: true },
  { name: '   ', currency: 'USD', color: 0, icon: null, balance: 5, includeBalance: true },
  { name: 'No currency', currency: '  ', color: 0, icon: null, balance: 5, includeBalance: true },
];

const toOld = (d: CreateAccountData) =>
  OldCreateAccountData({ ...d, color: Color(d.color), includeBalance: d.includeBalance });

describe('accounts (AccountCreator / WalletAccountLogic)', () => {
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
      let written = 0;
      for (const data of CREATE) {
        const before = await runOn(set, () =>
          runLegacy(AccountCreator.Tag.use((it) => it.createAccount(toOld(data), () => Effect.void))),
        );
        const after = await runOn(set, () => createAccount(data));
        expect(after, data.name).toEqual(before);
        written += after.tables.accounts!.length - set.accounts.length + after.tables.transactions!.length;
      }
      expect(written).toBeGreaterThan(CREATE.length * set.transactions.length);
    });

    it('editAccount (normalized row + adjustment to the new balance) of every account', async () => {
      await seed(set);
      const rows: Account[] = await table.findAll();
      const edits: Account[] = rows.flatMap((it) => [
        it,
        { ...it, name: ' Renamed ', currency: 'usd', icon: ' Bank ', includeInBalance: !it.includeInBalance },
      ]);
      for (const account of [...edits, ...set.accounts.filter((it) => it.isDeleted)]) {
        for (const newBalance of [0, 123.45, -10]) {
          const before = await runOn(set, () =>
            runLegacy(AccountCreator.Tag.use((it) => it.editAccount(account, newBalance, () => Effect.void))),
          );
          const after = await runOn(set, () => editAccount(account, newBalance));
          expect(after, `${account.id} → ${newBalance}`).toEqual(before);
        }
      }
    });

    it('calculateAccountBalance, upcoming / overdue of every account', async () => {
      await seed(set);
      let found = 0;
      for (const account of set.accounts) {
        const balance = await calculateAccountBalance(account).then(
          (it) => it,
          () => 'error',
        );
        const oldBalance = await accountLogic((it) => it.calculateAccountBalance(account)).then(
          (it) => it,
          () => 'error',
        );
        expect(balance, account.id).toBe(oldBalance);
        for (const range of RANGES) {
          const upcoming = await accountUpcoming(account.id, range);
          expect(upcoming.trns).toEqual(
            (await accountLogic((it) => it.upcoming(account, range))).map(fromDomainTransaction),
          );
          expect(upcoming.income).toBe(await accountLogic((it) => it.calculateUpcomingIncome(account, range)));
          expect(upcoming.expenses).toBe(await accountLogic((it) => it.calculateUpcomingExpenses(account, range)));
          const overdue = await accountOverdue(account.id, range);
          expect(overdue.trns).toEqual(
            (await accountLogic((it) => it.overdue(account, range))).map(fromDomainTransaction),
          );
          expect(overdue.income).toBe(await accountLogic((it) => it.calculateOverdueIncome(account, range)));
          expect(overdue.expenses).toBe(await accountLogic((it) => it.calculateOverdueExpenses(account, range)));
          found += upcoming.trns.length + overdue.trns.length;
        }
      }
      if (set === PLANNED) expect(found).toBeGreaterThan(10);
    });
  });
});
