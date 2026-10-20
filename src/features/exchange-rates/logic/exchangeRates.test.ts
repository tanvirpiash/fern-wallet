/**
 * Equivalence of the exchange helper with Kotlin `ExchangeRatesLogic` (old unit through the real app runtime) on
 * the repository data sets: every currency pair, every account, sums over all rows.
 */
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, DATA_SETS, plannedAndLoans, seed } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { findAll as findAllAccountRows } from '@ivy/features/accounts/data/accounts';
import { findFirstOrNull } from '@ivy/features/settings/data/settings';
import { findAll as findAllTransactionRows } from '@ivy/features/transactions/data/transactions';
import {
  ExchangeRatesLogic,
  sumInBaseCurrency as oldSum,
} from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import {
  accountAmountInBaseCurrency,
  accountCurrencies,
  amountInBaseCurrency,
  convertAmount,
  sumInBaseCurrency,
} from './exchangeRates';

const old = <A>(f: (logic: ExchangeRatesLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(ExchangeRatesLogic.Tag.use(f));

const CODES = ['EUR', 'USD', 'GBP', ' gbp ', 'bgn', 'BGN', ' bgn ', 'JPY', 'XXX', ''];

/** The rows the legacy model can hold (an infinite amount makes its `BigDecimal` throw — Kotlin's too). */
async function finiteRows() {
  return (await findAllTransactionRows()).filter(
    (it) => Number.isFinite(it.amount) && Number.isFinite(it.toAmount ?? 0),
  );
}

const settled = <T>(p: Promise<T>): Promise<{ value?: T; error?: string }> =>
  p.then(
    (value) => ({ value }),
    (e: unknown) => ({ error: String(e) }),
  );

describe('exchange rates (ExchangeRatesLogic)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each([...DATA_SETS, plannedAndLoans(at('2022-05-20T12:00:00Z'))])('$name', (set) => {
    beforeAll(() => seed(set));

    it('amountBaseCurrency(amount, currency, base) and convertAmount for every pair', async () => {
      const bases = [...CODES, (await findFirstOrNull())?.currency ?? 'EUR'];
      for (const base of bases) {
        for (const from of CODES) {
          expect(await amountInBaseCurrency(12.34, from, base)).toBe(
            await old((it) => it.amountBaseCurrency(12.34, from, base)),
          );
          for (const to of CODES) {
            expect(await convertAmount(base, 7.77, from, to)).toBe(
              await old((it) => it.convertAmount(base, 7.77, from, to)),
            );
          }
        }
      }
    });

    it('amountBaseCurrency(transaction, base, accounts) of every row', async () => {
      const legacyAccounts = await findAllAccountRows(); // the legacy `Account` has the row's shape
      const currencies = await accountCurrencies();
      for (const row of await finiteRows()) {
        for (const base of ['EUR', 'USD', ' bgn ']) {
          expect(await accountAmountInBaseCurrency(row.amount, row.accountId, base, currencies)).toBe(
            await old((it) => it.amountBaseCurrency(toLegacyTransaction(row), base, legacyAccounts)),
          );
        }
      }
    });

    it('sumInBaseCurrency of all rows (throws without a settings row)', async () => {
      const rows = await finiteRows();
      const expected = await settled(
        runLegacy(
          Effect.provide(
            Effect.gen(function* () {
              return yield* oldSum(
                rows.map((it) => toLegacyTransaction(it)),
                yield* ExchangeRatesLogic.Tag,
                yield* SettingsDao.Tag,
                yield* AccountDao.Tag,
              );
            }),
            Layer.mergeAll(SettingsDao.layer, AccountDao.layer),
          ),
        ),
      );
      const actual = await settled(sumInBaseCurrency(rows));
      expect(actual.value).toBe(expected.value);
      expect(actual.error != null).toBe(expected.error != null);
    });
  });
});
