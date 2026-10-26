/**
 * A loan that moves to an account in another currency converts every record of another currency afresh into the
 * new loan currency (Kotlin kept the old converted amount of a record whose own currency didn't change: a USD loan
 * with a 20 EUR record (= 40 USD) moved to JPY still said "40" — now in JPY). Same for editing the loan, editing its
 * main transaction's account and moving the loans of a deleted account.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { findById as findAccount, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { saveRates } from '@fern/features/exchange-rates/data/exchangeRates';
import { findLoanTransaction } from '@fern/features/transactions/logic/transactionRules';
import { deleteAccount } from '@fern/features/transactions/logic/transactionsActions';
import { account, EUR_ACCOUNT, seedWallet, USD_ACCOUNT } from '../../../../test/featureFixtures';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { LoanRecordType } from '../data/loanRecords';
import { findAll as findAllLoans, LoanType } from '../data/loans';
import { updateAssociatedLoanData } from './loanTransactions';
import { addLoan, addLoanRecord, editLoan } from './loanWrites';

const JPY_ACCOUNT = '0a000000-0000-0000-0000-0000000000a3';
const USD_2 = '0a000000-0000-0000-0000-0000000000a4';

const converted = () =>
  queryAll<{ note: string; accountId: string; convertedAmount: number | null }>(
    'SELECT note, accountId, convertedAmount FROM loan_records ORDER BY note',
  );

/** A USD loan (on the USD account) with a 20 EUR record (converted: 40 USD) and a 50 USD record. */
async function seedLoan(): Promise<void> {
  await saveAccounts([
    { ...account(JPY_ACCOUNT, 'JPY', 3), name: 'Yen' },
    { ...account(USD_2, 'USD', 4), name: 'Dollars 2' },
  ]);
  // 1 USD = 0.5 EUR (seedWallet) = 150 JPY
  await saveRates([{ baseCurrency: 'USD', currency: 'JPY', rate: 150, manualOverride: false }]);
  await addLoan({
    name: 'Car',
    amount: 500,
    type: LoanType.BORROW,
    color: 0,
    icon: null,
    account: await findAccount(USD_ACCOUNT),
    note: null,
    createLoanTransaction: true,
    dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
  });
  const loan = (await findAllLoans())[0]!;
  const record = async (note: string, amount: number, accountId: string) =>
    addLoanRecord(loan, {
      note,
      amount,
      dateTime: Instant.parse('2026-01-02T10:00:00Z'),
      interest: false,
      account: await findAccount(accountId),
      createLoanRecordTransaction: false,
      convertedAmount: null,
      loanRecordType: LoanRecordType.DECREASE,
    });
  await record('eur', 20, EUR_ACCOUNT);
  await record('usd', 50, USD_ACCOUNT);
}

describe('a loan moving to another currency recalculates its records', () => {
  beforeEach(async () => {
    await seedWallet();
    await seedLoan();
  });
  afterEach(() => closeInMemoryDatabase());

  it('starts with the EUR record converted to USD', async () => {
    expect(await converted()).toEqual([
      { note: 'eur', accountId: EUR_ACCOUNT, convertedAmount: 40 },
      { note: 'usd', accountId: USD_ACCOUNT, convertedAmount: null },
    ]);
  });

  it('editLoan: USD → JPY converts both records into JPY (the EUR one afresh, not its old USD figure)', async () => {
    const loan = (await findAllLoans())[0]!;
    await editLoan(loan, { ...loan, accountId: JPY_ACCOUNT }, true);
    expect(await converted()).toEqual([
      { note: 'eur', accountId: EUR_ACCOUNT, convertedAmount: 6000 },
      { note: 'usd', accountId: USD_ACCOUNT, convertedAmount: 7500 },
    ]);
  });

  it('editLoan to another account in the same currency keeps the converted amounts', async () => {
    const loan = (await findAllLoans())[0]!;
    await editLoan(loan, { ...loan, accountId: USD_2 }, true);
    expect(await converted()).toEqual([
      { note: 'eur', accountId: EUR_ACCOUNT, convertedAmount: 40 },
      { note: 'usd', accountId: USD_ACCOUNT, convertedAmount: null },
    ]);
  });

  it("editing the loan's main transaction onto the JPY account converts the records afresh", async () => {
    const loan = (await findAllLoans())[0]!;
    const main = (await findLoanTransaction(loan.id))!;
    await updateAssociatedLoanData({ ...main, accountId: JPY_ACCOUNT });
    expect(await converted()).toEqual([
      { note: 'eur', accountId: EUR_ACCOUNT, convertedAmount: 6000 },
      { note: 'usd', accountId: USD_ACCOUNT, convertedAmount: 7500 },
    ]);
  });

  it('deleting its account with the loans moved to the JPY account converts the records afresh', async () => {
    await deleteAccount(USD_ACCOUNT, JPY_ACCOUNT);
    expect(await converted()).toEqual([
      // the USD record moved along onto the JPY account: now in the loan's currency, no conversion
      { note: 'eur', accountId: EUR_ACCOUNT, convertedAmount: 6000 },
      { note: 'usd', accountId: JPY_ACCOUNT, convertedAmount: null },
    ]);
  });
});
