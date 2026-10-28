/**
 * The editor's Save of a loan (record) transaction: the transaction, its tags and its loan / record are written
 * together, or none of them (real SQLite failures: a trigger raising ABORT).
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '@fern/core/db/database';
import { findById as findAccount } from '@fern/features/accounts/data/accounts';
import * as loanRecords from '@fern/features/loans/data/loanRecords';
import { LoanRecordType } from '@fern/features/loans/data/loanRecords';
import * as loans from '@fern/features/loans/data/loans';
import { addLoan, addLoanRecord } from '@fern/features/loans/logic/loanWrites';
import { newTag, saveTag } from '@fern/features/tags/logic/tags';
import * as transactions from '@fern/features/transactions/data/transactions';
import { closeInMemoryDatabase } from '../../../../../test/db/inMemoryDb';
import { seedWallet, USD_ACCOUNT } from '../../../../../test/featureFixtures';
import { saveEditedTransaction } from './editTransaction';

const failOn = (table: string) =>
  getDb().execSync(
    `CREATE TRIGGER fail_${table} BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'disk I/O error'); END`,
  );

async function seedLoan() {
  const account = (await findAccount(USD_ACCOUNT))!;
  await addLoan({
    name: 'Car',
    amount: 100,
    type: loans.LoanType.BORROW,
    color: 0,
    icon: null,
    account,
    note: null,
    createLoanTransaction: true,
    dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
  });
  const loan = (await loans.findAll())[0]!;
  await addLoanRecord(loan, {
    note: null,
    amount: 30,
    dateTime: Instant.parse('2026-01-02T10:00:00Z'),
    interest: false,
    account,
    createLoanRecordTransaction: true,
    convertedAmount: null,
    loanRecordType: LoanRecordType.DECREASE,
  });
  const record = (await loanRecords.findAllByLoanId(loan.id))[0]!;
  const main = (await transactions.findLoanTransaction(loan.id))!;
  const recordTransaction = (await transactions.findLoanRecordTransaction(record.id))!;
  return { loan, record, main, recordTransaction };
}

describe('saveEditedTransaction (the editor: transaction + tags + loan in one database transaction)', () => {
  beforeEach(async () => {
    await seedWallet();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.restoreAllMocks();
  });

  it("saves the loan transaction and its loan's new amount", async () => {
    const { loan, main } = await seedLoan();
    await saveEditedTransaction({ ...main, amount: 200 }, [], false);
    expect((await transactions.findById(main.id))!.amount).toBe(200);
    expect((await loans.findById(loan.id))!.amount).toBe(200);
  });

  it('the transaction write fails → its loan keeps the old amount (it was committed first, on its own)', async () => {
    const { loan, main } = await seedLoan();
    failOn('transactions');
    await expect(saveEditedTransaction({ ...main, amount: 200 }, [], false)).rejects.toThrow('disk I/O error');
    expect((await transactions.findById(main.id))!.amount).toBe(100);
    expect((await loans.findById(loan.id))!.amount).toBe(100);
  });

  it('a tag link fails → neither the record transaction nor its record changes', async () => {
    const { record, recordTransaction } = await seedLoan();
    const tag = newTag('car');
    await saveTag(tag);
    failOn('tags_association');
    await expect(saveEditedTransaction({ ...recordTransaction, amount: 50 }, [tag.id], false)).rejects.toThrow(
      'disk I/O error',
    );
    expect((await transactions.findById(recordTransaction.id))!.amount).toBe(30);
    expect((await loanRecords.findById(record.id))!.amount).toBe(30);
  });

  it('an invalid transaction (not stored) leaves its loan as it was too', async () => {
    const { loan, main } = await seedLoan();
    await saveEditedTransaction({ ...main, amount: 200, accountId: 'missing-account' }, [], false);
    expect((await transactions.findById(main.id))!.amount).toBe(100);
    expect((await loans.findById(loan.id))!.amount).toBe(100);
  });
});
