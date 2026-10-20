/**
 * Equivalence (domain pass D2a) of the account functions with the old `AccountRepository` / `AccountMapper` and of
 * `getBaseCurrency` with `CurrencyRepository` (real app runtime, realistic data sets), plus a characterization of
 * the new functions (inline snapshots recorded after old and new matched).
 */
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
  deleteAccount,
  deleteAllAccounts,
  findAccount,
  findAllAccounts,
  saveAccount,
  saveAccounts,
  toValidAccount,
  type ValidAccount,
} from './accounts';

const old = <A>(f: (repository: AccountRepository) => import('effect/Effect').Effect<A>): Promise<A> =>
  runLegacy(AccountRepository.Tag.use(f));

const line = (a: ValidAccount) =>
  `${a.id} ${JSON.stringify(a.name)} ${a.currency} icon=${a.icon ?? '-'} order=${a.orderNum} inBalance=${a.includeInBalance} synced=${a.isSynced}`;

describe('accounts ≡ AccountRepository / AccountMapper / CurrencyRepository', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('getBaseCurrency', async () => {
      const expected = await runLegacy(CurrencyRepository.Tag.use((it) => it.getBaseCurrency()));
      expect(await getBaseCurrency()).toBe(expected.code);
    });

    it('findAll (first read and the memoized one)', async () => {
      const actual = (await findAllAccounts()).map(toDomainAccount);
      expect(actual).toEqual(await old((r) => r.findAll()));
      expect(actual).toEqual(await old((r) => r.findAll()));
    });

    it('findById of every row (deleted, blank and missing ones too)', async () => {
      for (const id of [...set.accounts.map((it) => it.id), 'missing']) {
        const actual = await findAccount(id);
        expect(actual != null ? toDomainAccount(actual) : null).toEqual(await old((r) => r.findById(AccountId(id))));
      }
    });

    it('save / saveMany / delete write the same rows', async () => {
      const valid = await findAllAccounts();
      const copies = valid.map((it) => ({ ...it, id: `${it.id}-copy`, isSynced: false }));
      await old((r) => r.saveMany(copies.map(toDomainAccount)));
      const oldRows = await Promise.all(copies.map((it) => table.findById(it.id)));
      for (const it of copies) await old((r) => r.deleteById(AccountId(it.id)));
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(copies.map(() => null));

      await saveAccounts(copies);
      expect(await Promise.all(copies.map((it) => table.findById(it.id)))).toEqual(oldRows);
      for (const it of copies) await deleteAccount(it.id);

      for (const it of copies) {
        await old((r) => r.save(toDomainAccount(it)));
        const oldRow = await table.findById(it.id);
        await table.deleteById(it.id);
        await saveAccount(it);
        expect(await table.findById(it.id)).toEqual(oldRow);
        await table.deleteById(it.id);
      }
    });

    it('fromDomainAccount ≡ AccountMapper.toEntity', async () => {
      for (const it of await old((r) => r.findAll())) {
        expect(fromDomainAccount(it)).toEqual({ ...(await findAccount(it.id.value)), isSynced: true });
      }
    });
  });

  it('deleteAll ≡ AccountRepository.deleteAll', async () => {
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
    });
  });
});
