/**
 * Characterization of the account functions (domain pass D2a: Kotlin `AccountRepository` / `AccountMapper`) and of
 * `getBaseCurrency` (`CurrencyRepository`) on realistic data sets.
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared them with the old repository / mapper
 * (real app runtime) — all equal; the snapshots were recorded from the unchanged new functions right after. The
 * "adapter" tests check the thin `AccountRepository` / `CurrencyRepository` adapters the legacy Acts still use.
 */
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import {
  account,
  DATA_SETS,
  INVALID_ROWS,
  MULTI_CURRENCY,
  NO_SETTINGS,
  seed,
} from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { AccountId } from '@ivy/data/model/Account';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { fromDomainAccount, toDomainAccount } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/accounts';
import {
  accountRow,
  deleteAccount,
  deleteAllAccounts,
  findAccount,
  findAllAccounts,
  saveAccount,
  saveAccounts,
  toValidAccount,
  validAccountsById,
  type ValidAccount,
} from './accounts';

// the adapters aren't in the app layer any more (no new code calls them): built from their own layer
const old = <A>(f: (repository: AccountRepository) => Effect.Effect<A>): Promise<A> =>
  runLegacy(Effect.provide(AccountRepository.Tag.use(f), AccountRepository.layer));

const line = (a: ValidAccount) =>
  `${a.id} ${JSON.stringify(a.name)} ${a.currency} icon=${a.icon ?? '-'} order=${a.orderNum} inBalance=${a.includeInBalance} synced=${a.isSynced}`;

describe('accounts (AccountRepository / AccountMapper / CurrencyRepository)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('reads (golden): base currency, findAll, findById of every row', async () => {
      const reads: Record<string, unknown> = {
        baseCurrency: await getBaseCurrency(),
        findAll: (await findAllAccounts()).map(line),
      };
      for (const id of [...set.accounts.map((it) => it.id), 'missing']) {
        const found = await findAccount(id);
        reads[`findById ${id}`] = found != null ? line(found) : null;
      }
      expect(reads).toMatchSnapshot();
      expect(Array.from((await validAccountsById()).values())).toEqual(await findAllAccounts());
    });

    it('writes: save / saveMany store the toEntity row, deleteById removes it', async () => {
      const copies = (await findAllAccounts()).map((it) => ({ ...it, id: `${it.id}-copy`, isSynced: false }));
      await saveAccounts(copies);
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(copies.map(accountRow));
      for (const it of copies) await deleteAccount(it.id);
      for (const it of copies) {
        await saveAccount(it);
        expect(await table.findById(it.id)).toEqual({ ...it, isSynced: true, isDeleted: false });
        await deleteAccount(it.id);
        expect(await table.findById(it.id)).toBeNull();
      }
    });

    it('adapter: CurrencyRepository.getBaseCurrency, AccountRepository.findById / save', async () => {
      const currency = Effect.provide(
        CurrencyRepository.Tag.use((it) => it.getBaseCurrency()),
        CurrencyRepository.layer,
      );
      expect((await runLegacy(currency)).code).toBe(await getBaseCurrency());
      for (const id of [...set.accounts.map((it) => it.id), 'missing']) {
        const found = await findAccount(id);
        expect(await old((r) => r.findById(AccountId(id)))).toEqual(found != null ? toDomainAccount(found) : null);
      }
      for (const it of await findAllAccounts()) {
        const copy = { ...it, id: `${it.id}-copy`, isSynced: false };
        await old((r) => r.save(toDomainAccount(copy)));
        expect(await table.findById(copy.id)).toEqual(accountRow(copy));
        expect(fromDomainAccount(toDomainAccount(copy))).toEqual(accountRow(copy));
        await deleteAccount(copy.id);
      }
    });
  });

  it('deleteAll (and its adapter)', async () => {
    await seed(MULTI_CURRENCY);
    await old((r) => r.deleteAll());
    expect(await table.findAll()).toEqual([]);
    await seed(MULTI_CURRENCY);
    await deleteAllAccounts();
    expect(await table.findAll()).toEqual([]);
  });

  describe('characterization', () => {
    it('multi-currency', async () => {
      await seed(MULTI_CURRENCY);
      expect((await findAllAccounts()).map(line)).toMatchInlineSnapshot(`
        [
          "usd "Cash" USD icon=cash order=0 inBalance=true synced=false",
          "eur "Bank" EUR icon=bank order=1 inBalance=true synced=false",
          "gbp "London" GBP icon=- order=2 inBalance=false synced=false",
          "none "No currency" EUR icon=- order=3 inBalance=true synced=false",
          "blank "Blank currency" EUR icon=- order=4 inBalance=true synced=false",
        ]
      `);
    });

    it('invalid rows', async () => {
      await seed(INVALID_ROWS);
      expect((await findAllAccounts()).map(line)).toMatchInlineSnapshot(`
        [
          "usd "Cash" USD icon=- order=0 inBalance=true synced=false",
          "other "Other" EUR icon=- order=1 inBalance=true synced=false",
          "none "Default" BGN icon=- order=4 inBalance=true synced=false",
        ]
      `);
      expect(await findAccount('deleted')).toBeNull();
      expect(await findAccount('blankName')).toBeNull();
    });

    it('no settings row: the device region currency', async () => {
      await seed(NO_SETTINGS);
      expect(await getBaseCurrency()).toBe('USD');
      expect((await findAllAccounts()).map(line)).toMatchInlineSnapshot(`
        [
          "none "Wallet" USD icon=- order=0 inBalance=true synced=false",
        ]
      `);
    });

    it('toValidAccount is pure', () => {
      expect(toValidAccount(account('x', { name: ' A ', currency: ' chf ', icon: ' Wallet ' }), 'EUR')).toMatchObject({
        name: 'A',
        currency: 'CHF',
        icon: 'wallet',
      });
      expect(toValidAccount(account('x', { currency: null }), 'EUR')?.currency).toBe('EUR');
      expect(toValidAccount(account('x', { isDeleted: true }), 'EUR')).toBeNull();
      expect(toValidAccount(account('x', { name: ' \n ' }), 'EUR')).toBeNull();
    });
  });
});
