/**
 * A loan / record flow that fails part way writes nothing (its loan, records and transactions stay as they were) and
 * reports the failure. The failures are real SQLite errors (a trigger raising ABORT on the flow's last write).
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '@fern/core/db/database';
import { findById as findAccount } from '@fern/features/accounts/data/accounts';
import * as transactions from '@fern/features/transactions/data/transactions';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { seedWallet, USD_ACCOUNT } from '../../../../test/featureFixtures';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType } from '../data/loanRecords';
import * as loans from '../data/loans';
import { addLoan, addLoanRecord, editLoan, editLoanRecord, removeLoan, removeLoanRecord } from './loanWrites';

const failOn = (table: string, event: 'INSERT' | 'DELETE') =>
  getDb().execSync(
    `CREATE TRIGGER fail_${table} BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT, 'disk I/O error'); END`,
  );

async function seedLoanWithRecord() {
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
  return { loan, record };
}

const amounts = async (loanId: string) =>
  (await transactions.findAllByLoanId(loanId)).map((it) => it.amount).sort((a, b) => a - b);

describe('loan flows that fail part way', () => {
  beforeEach(async () => {
    await seedWallet();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.restoreAllMocks();
  });

  it('editLoan: the loan write fails → the transaction it already updated stays as it was', async () => {
    const { loan } = await seedLoanWithRecord();
    failOn('loans', 'INSERT');
    await expect(editLoan(loan, { ...loan, amount: 200 }, true)).rejects.toThrow('disk I/O error');
    expect((await loans.findById(loan.id))!.amount).toBe(100);
    expect(await amounts(loan.id)).toEqual([30, 100]);
  });

  it('editLoanRecord: the record write fails → its transaction stays as it was', async () => {
    const { loan, record } = await seedLoanWithRecord();
    failOn('loan_records', 'INSERT');
    await expect(
      editLoanRecord(loan, {
        newLoanRecord: { ...record, amount: 50 },
        originalLoanRecord: record,
        createLoanRecordTransaction: true,
        reCalculateLoanAmount: false,
      }),
    ).rejects.toThrow('disk I/O error');
    expect((await loanRecords.findById(record.id))!.amount).toBe(30);
    expect(await amounts(loan.id)).toEqual([30, 100]);
  });

  it('removeLoanRecord: the record delete fails → its transaction is not deleted', async () => {
    const { loan, record } = await seedLoanWithRecord();
    failOn('loan_records', 'DELETE');
    await expect(removeLoanRecord(record)).rejects.toThrow('disk I/O error');
    expect(await loanRecords.findById(record.id)).not.toBeNull();
    expect(await amounts(loan.id)).toEqual([30, 100]);
  });

  it('removeLoan: a failure is reported (the screen stays open) and nothing is deleted', async () => {
    const { loan, record } = await seedLoanWithRecord();
    failOn('loans', 'DELETE');
    await expect(removeLoan(loan)).rejects.toThrow('disk I/O error');
    expect(await loans.findById(loan.id)).not.toBeNull();
    expect(await loanRecords.findById(record.id)).not.toBeNull();
    expect(await amounts(loan.id)).toEqual([30, 100]);
  });

  it('addLoan: the main transaction write fails → no loan without its transaction', async () => {
    failOn('transactions', 'INSERT');
    await expect(seedLoanWithRecord()).rejects.toThrow('disk I/O error');
    expect(await loans.findAll()).toEqual([]);
  });
});
