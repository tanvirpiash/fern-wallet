/**
 * Characterization of the exchange helper (Kotlin `ExchangeRatesLogic`) on the repository data sets: currency pairs
 * (codes as stored), every row's amount in the base currency, sums.
 *
 * Snapshot change 2026-10-25 (user decision "missing exchange rate"): a pair without a stored rate (lower-case /
 * padded / unknown codes, or no row) used to convert 1:1; now it's null (no conversion) and the sum leaves it out.
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file compared every pair of 10 codes × 11 base
 * currencies, every row × 3 bases and the sums with the old `ExchangeRatesLogic` (real app runtime) on the same 5
 * data sets — all equal; the snapshots were recorded from the unchanged new functions right after.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { at, DATA_SETS, plannedAndLoans, seed } from '../../../../test/repositoryDataSets';
import { findFirstOrNull } from '@fern/features/settings/data/settings';
import { findAll as findAllTransactionRows } from '@fern/features/transactions/data/transactions';
import {
  accountAmountInBaseCurrency,
  accountCurrencies,
  amountInBaseCurrency,
  convertAmount,
  sumInBaseCurrency,
} from './exchangeRates';

const CODES = ['EUR', 'USD', 'GBP', ' gbp ', 'BGN', 'JPY', 'XXX'];

describe('exchange rates (Kotlin ExchangeRatesLogic)', () => {
  beforeAll(() => openInMemoryDatabase());
  afterAll(() => closeInMemoryDatabase());

  describe.each([...DATA_SETS, plannedAndLoans(at('2022-05-20T12:00:00Z'))])('$name', (set) => {
    beforeAll(() => seed(set));

    it('amountInBaseCurrency and convertAmount for currency pairs', async () => {
      const lines: string[] = [];
      for (const base of [(await findFirstOrNull())?.currency ?? 'EUR', 'USD']) {
        for (const from of CODES) {
          lines.push(`${base} ← ${from}: ${await amountInBaseCurrency(12.34, from, base)}`);
          const converted: (number | null)[] = [];
          for (const to of CODES) converted.push(await convertAmount(base, 7.77, from, to));
          lines.push(`${base}: ${from} → [${CODES.join(',')}]: ${converted.map(String).join(' ')}`);
        }
      }
      expect(lines).toMatchSnapshot();
    });

    it("every row's amount in the base currency, and the sum (throws without a settings row)", async () => {
      const rows = await findAllTransactionRows();
      const currencies = await accountCurrencies();
      const lines: string[] = [];
      for (const row of rows) {
        const values: (number | null)[] = [];
        for (const base of ['EUR', 'USD', ' bgn ']) {
          values.push(await accountAmountInBaseCurrency(row.amount, row.accountId, base, currencies));
        }
        lines.push(`${row.id}: ${values.map(String).join(' ')}`);
      }
      const sum = await sumInBaseCurrency(rows).then(String, (e: unknown) => `error: ${String(e)}`);
      expect({ lines, sum }).toMatchSnapshot();
    });
  });
});
