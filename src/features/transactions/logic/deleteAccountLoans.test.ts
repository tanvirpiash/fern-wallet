/**
 * Deleting an account that has loans (user decision 2026-10-25): the loans on it and the records on it first move to
 * the account the user picked — like editing a loan's / record's account (`editLoan` / `editLoanRecord`): the loan's
 * main transaction and the records' transactions move along, converted record amounts are recalculated — and all of
 * it happens in the same database transaction as the delete.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb, queryAll } from '@fern/core/db/database';
import { findById as findAccount, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { LoanRecordType } from '@fern/features/loans/data/loanRecords';
import { LoanType, findAll as findAllLoans } from '@fern/features/loans/data/loans';
import { AccountHasLoansError, addLoan, addLoanRecord } from '@fern/features/loans/logic/loanWrites';
import { account, EUR_ACCOUNT, seedWallet, USD_ACCOUNT } from '../../../../test/featureFixtures';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { deleteAccount, loanMoveOptions } from './transactionsActions';

const GONE = '0a000000-0000-0000-0000-0000000000ff';
const AT = Instant.parse('2026-01-02T10:00:00Z');

async function loanId(name: string): Promise<string> {
  return (await findAllLoans()).find((it) => it.name === name)!.id;
}

/**
 * Loan "A" (borrowed 500) on Gone (USD) with its main transaction, a record of 50 on Gone and one of 20 on the EUR
 * account (with their transactions); loan "B" on the USD account with a record of 10 on Gone; loan "C" on the EUR
 * account (untouched).
 */
async function seedLoans(): Promise<void> {
  await saveAccounts([{ ...account(GONE, 'USD', 5), name: 'Gone' }]);
  const gone = (await findAccount(GONE))!;
  const usd = (await findAccount(USD_ACCOUNT))!;
  const eur = (await findAccount(EUR_ACCOUNT))!;
  const newLoan = (name: string, acc: typeof gone) => ({
    name,
    amount: 500,
    type: LoanType.BORROW,
    color: 0,
    icon: null,
    account: acc,
    note: null,
    createLoanTransaction: true,
    dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
  });
  await addLoan(newLoan('A', gone));
  await addLoan(newLoan('B', usd));
  await addLoan(newLoan('C', eur));
  const loans = await findAllLoans();
  const record = (note: string, amount: number, acc: typeof gone) => ({
    note,
    amount,
    dateTime: AT,
    interest: false,
    account: acc,
    createLoanRecordTransaction: true,
    convertedAmount: null,
    loanRecordType: LoanRecordType.DECREASE,
  });
  await addLoanRecord(
    loans.find((it) => it.name === 'A')!,
    record('a1', 50, gone),
  );
  await addLoanRecord(
    loans.find((it) => it.name === 'A')!,
    record('a2', 20, eur),
  );
  await addLoanRecord(
    loans.find((it) => it.name === 'B')!,
    record('b1', 10, gone),
  );
}

const loanAccounts = () =>
  queryAll<{ name: string; accountId: string }>('SELECT name, accountId FROM loans ORDER BY name');
const records = () =>
  queryAll<{ note: string; accountId: string; convertedAmount: number | null }>(
    'SELECT note, accountId, convertedAmount FROM loan_records ORDER BY note',
  );
const loanTransactions = () =>
  queryAll<{ title: string; type: string; amount: number; accountId: string }>(
    'SELECT title, type, amount, accountId FROM transactions WHERE loanId IS NOT NULL ORDER BY title',
  );

describe('deleting an account that has loans', () => {
  beforeEach(async () => {
    await seedWallet();
    await seedLoans();
  });
  afterEach(() => closeInMemoryDatabase());

  it('offers the other accounts, same currency first, and counts the loans on it or with a record on it', async () => {
    const options = await loanMoveOptions(GONE);
    expect(options.loanCount).toBe(2); // A (on it), B (a record on it); C isn't
    expect(options.currency).toBe('USD');
    expect(options.accounts.map((it) => [it.id, it.currency])).toEqual([
      [USD_ACCOUNT, 'USD'],
      [EUR_ACCOUNT, 'EUR'],
    ]);
    // from the EUR account: another EUR account first, then the others in their order; itself left out
    const EURO_2 = '0a000000-0000-0000-0000-0000000000fd';
    await saveAccounts([{ ...account(EURO_2, ' eur ', 9), name: 'Euro 2' }]);
    expect((await loanMoveOptions(EUR_ACCOUNT)).accounts.map((it) => it.id)).toEqual([EURO_2, USD_ACCOUNT, GONE]);
    expect((await loanMoveOptions(EUR_ACCOUNT)).loanCount).toBe(2); // C (on it), A (a record on it)
    expect((await loanMoveOptions(USD_ACCOUNT)).loanCount).toBe(1);
  });

  it('moves the loans, their records on it and their transactions to the picked account, then deletes it', async () => {
    const before = await records();
    await deleteAccount(GONE, USD_ACCOUNT);

    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: GONE })).toEqual([]);
    expect(await loanAccounts()).toEqual([
      { name: 'A', accountId: USD_ACCOUNT },
      { name: 'B', accountId: USD_ACCOUNT },
      { name: 'C', accountId: EUR_ACCOUNT },
    ]);
    expect(await records()).toEqual([
      { note: 'a1', accountId: USD_ACCOUNT, convertedAmount: null },
      before.find((it) => it.note === 'a2'), // on the EUR account: stays (its conversion too: same loan currency)
      { note: 'b1', accountId: USD_ACCOUNT, convertedAmount: null },
    ]);
    expect(await loanTransactions()).toEqual([
      { title: 'A', type: 'INCOME', amount: 500, accountId: USD_ACCOUNT },
      { title: 'B', type: 'INCOME', amount: 500, accountId: USD_ACCOUNT },
      { title: 'C', type: 'INCOME', amount: 500, accountId: EUR_ACCOUNT },
      { title: 'a1', type: 'EXPENSE', amount: 50, accountId: USD_ACCOUNT },
      { title: 'a2', type: 'EXPENSE', amount: 20, accountId: EUR_ACCOUNT },
      { title: 'b1', type: 'EXPENSE', amount: 10, accountId: USD_ACCOUNT },
    ]);
    expect(await queryAll('SELECT id FROM loan_records WHERE accountId = :id', { id: GONE })).toEqual([]);
    expect(await queryAll('SELECT id FROM transactions WHERE accountId = :id', { id: GONE })).toEqual([]);
  });

  it('to an account in another currency: amounts stay as they are, record conversions are recalculated', async () => {
    await deleteAccount(GONE, EUR_ACCOUNT);
    expect(await loanAccounts()).toEqual([
      { name: 'A', accountId: EUR_ACCOUNT },
      { name: 'B', accountId: USD_ACCOUNT },
      { name: 'C', accountId: EUR_ACCOUNT },
    ]);
    // A is in EUR now: its records on EUR need no conversion; B (USD) converts its record now in EUR (1 USD = 0.5 EUR)
    expect(await records()).toEqual([
      { note: 'a1', accountId: EUR_ACCOUNT, convertedAmount: null },
      { note: 'a2', accountId: EUR_ACCOUNT, convertedAmount: null },
      { note: 'b1', accountId: EUR_ACCOUNT, convertedAmount: 20 },
    ]);
    expect(await loanTransactions()).toEqual([
      { title: 'A', type: 'INCOME', amount: 500, accountId: EUR_ACCOUNT },
      { title: 'B', type: 'INCOME', amount: 500, accountId: USD_ACCOUNT },
      { title: 'C', type: 'INCOME', amount: 500, accountId: EUR_ACCOUNT },
      { title: 'a1', type: 'EXPENSE', amount: 50, accountId: EUR_ACCOUNT },
      { title: 'a2', type: 'EXPENSE', amount: 20, accountId: EUR_ACCOUNT },
      { title: 'b1', type: 'EXPENSE', amount: 10, accountId: EUR_ACCOUNT },
    ]);
  });

  it('is atomic: a failing delete leaves the loans, records and transactions where they were', async () => {
    const snapshot = async () => [await loanAccounts(), await records(), await loanTransactions()];
    const before = await snapshot();
    getDb().execSync("CREATE TRIGGER fail BEFORE DELETE ON accounts BEGIN SELECT RAISE(ABORT, 'disk I/O error'); END");
    await expect(deleteAccount(GONE, USD_ACCOUNT)).rejects.toThrow('disk I/O error');
    expect(await snapshot()).toEqual(before);
    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: GONE })).toEqual([{ id: GONE }]);
  });

  it('refuses without an account to move the loans to, or with an invalid one; nothing changes', async () => {
    const snapshot = async () => [await loanAccounts(), await records(), await loanTransactions()];
    const before = await snapshot();
    await expect(deleteAccount(GONE)).rejects.toThrow(AccountHasLoansError);
    await expect(deleteAccount(GONE, GONE)).rejects.toThrow(AccountHasLoansError);
    await expect(deleteAccount(GONE, '0a000000-0000-0000-0000-000000000999')).rejects.toThrow(AccountHasLoansError);
    expect(await snapshot()).toEqual(before);
    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: GONE })).toEqual([{ id: GONE }]);
  });

  it('an account without loans is deleted without a target', async () => {
    const SPARE = '0a000000-0000-0000-0000-0000000000fe';
    await saveAccounts([{ ...account(SPARE, 'USD', 6), name: 'Spare' }]);
    expect((await loanMoveOptions(SPARE)).loanCount).toBe(0);
    await deleteAccount(SPARE);
    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: SPARE })).toEqual([]);
    expect(await loanId('A')).toBeDefined();
  });
});
