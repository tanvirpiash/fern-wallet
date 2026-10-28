import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import type { Account } from '@fern/features/accounts/data/accounts';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import * as loans from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import * as loanSync from './loanTransactions';
import {
  addLoan,
  addLoanRecord,
  createLoan,
  createLoanRecord,
  editLoan,
  editLoanRecord,
  removeLoan,
  removeLoanRecord,
  reorderLoans,
  type NewLoanData,
  type NewLoanRecordData,
} from './loanWrites';

/** the handle of the flow's database transaction (its sync calls run inside it) */
const TX = expect.objectContaining({ execute: expect.any(Function), transaction: expect.any(Function) });

// The loan ↔ transaction sync has its own tests (`loanTransactions.test.ts`); here only the calls are checked.
vi.mock('./loanTransactions', () => ({
  createAssociatedLoanTransaction: vi.fn(async () => undefined),
  editAssociatedLoanTransaction: vi.fn(async () => undefined),
  deleteAssociatedLoanTransactions: vi.fn(async () => undefined),
  recalculateLoanRecords: vi.fn(async () => undefined),
  convertedAmountForNewRecord: vi.fn(async () => 42),
  convertedAmountForEditedRecord: vi.fn(async () => 7),
  createAssociatedLoanRecordTransaction: vi.fn(async () => undefined),
  editAssociatedLoanRecordTransaction: vi.fn(async () => undefined),
  deleteAssociatedLoanRecordTransaction: vi.fn(async () => undefined),
}));

const account: Account = {
  name: 'Cash',
  currency: 'USD',
  color: 0,
  icon: null,
  orderNum: 0,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id: 'a1',
};

const newLoan = (overrides: Partial<NewLoanData> = {}): NewLoanData => ({
  name: '  Car  ',
  amount: 1000,
  type: LoanType.LEND,
  color: 0xff112233,
  icon: 'car',
  account,
  note: 'note',
  createLoanTransaction: true,
  dateTime: LocalDateTime.of(2024, 5, 1, 9, 30),
  ...overrides,
});

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  name: 'Car',
  amount: 1000,
  type: LoanType.BORROW,
  color: 0,
  icon: null,
  orderNum: 0,
  accountId: null,
  note: null,
  isSynced: true,
  isDeleted: false,
  dateTime: null,
  id: 'l1',
  ...overrides,
});

const newRecord = (overrides: Partial<NewLoanRecordData> = {}): NewLoanRecordData => ({
  note: ' paid back ',
  amount: 100,
  dateTime: Instant.ofEpochMilli(1_700_000_000_000),
  interest: false,
  account,
  createLoanRecordTransaction: true,
  convertedAmount: null,
  loanRecordType: LoanRecordType.DECREASE,
  ...overrides,
});

const record = (overrides: Partial<LoanRecord> = {}): LoanRecord => ({
  loanId: 'l1',
  amount: 100,
  note: null,
  dateTime: Instant.ofEpochMilli(1_700_000_000_000),
  interest: false,
  accountId: null,
  convertedAmount: null,
  loanRecordType: LoanRecordType.DECREASE,
  isSynced: true,
  isDeleted: false,
  id: 'r1',
  ...overrides,
});

describe('loan writes', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('createLoan saves a trimmed loan after the last one (signed ARGB color)', async () => {
    await loans.save(loan({ id: 'old', orderNum: 4 }));
    const id = await createLoan(newLoan());
    const saved = await loans.findById(id ?? '');
    expect(saved).toMatchObject({
      name: 'Car',
      amount: 1000,
      type: LoanType.LEND,
      color: 0xff112233 | 0,
      icon: 'car',
      note: 'note',
      orderNum: 5,
      accountId: 'a1',
      isSynced: false,
    });
    expect(saved?.dateTime?.equals(LocalDateTime.of(2024, 5, 1, 9, 30))).toBe(true);
  });

  it('createLoan: the first loan gets orderNum 0; blank names and non-positive amounts are not saved', async () => {
    expect(await createLoan(newLoan({ name: '   ' }))).toBeNull();
    expect(await createLoan(newLoan({ amount: 0 }))).toBeNull();
    expect(await loans.findAll()).toEqual([]);
    const id = await createLoan(newLoan({ account: null }));
    expect(await loans.findById(id ?? '')).toMatchObject({ orderNum: 0, accountId: null });
  });

  it('addLoan creates the main transaction only for a saved loan', async () => {
    const data = newLoan();
    await addLoan(data);
    const [saved] = await loans.findAll();
    expect(loanSync.createAssociatedLoanTransaction).toHaveBeenCalledWith(data, saved?.id, TX);

    await addLoan(newLoan({ amount: -1 }));
    expect(loanSync.createAssociatedLoanTransaction).toHaveBeenCalledTimes(1);
  });

  it('editLoan recalculates records for the old → new account, syncs the transaction, then saves unsynced', async () => {
    const current = loan({ accountId: 'a1' });
    const edited = loan({ accountId: 'a2', name: 'Bike', amount: 500 });
    const order: string[] = [];
    vi.mocked(loanSync.recalculateLoanRecords).mockImplementationOnce(async () => void order.push('recalculate'));
    vi.mocked(loanSync.editAssociatedLoanTransaction).mockImplementationOnce(
      async () => void order.push('transaction'),
    );

    await editLoan(current, edited, true);

    expect(order).toEqual(['recalculate', 'transaction']);
    expect(loanSync.recalculateLoanRecords).toHaveBeenCalledWith('a1', 'a2', 'l1', TX);
    expect(loanSync.editAssociatedLoanTransaction).toHaveBeenCalledWith(edited, true, TX);
    expect(await loans.findById('l1')).toEqual({ ...edited, isSynced: false });
  });

  it('editLoan without a loaded loan skips the recalculation', async () => {
    await editLoan(null, loan(), false);
    expect(loanSync.recalculateLoanRecords).not.toHaveBeenCalled();
    expect(loanSync.editAssociatedLoanTransaction).toHaveBeenCalledTimes(1);
    expect(await loans.findById('l1')).not.toBeNull();
  });

  it('an invalid loan edit (blank name, amount not positive) writes nothing, not even its transaction', async () => {
    await editLoan(loan(), loan({ name: ' ' }), true);
    await editLoan(loan(), loan({ amount: 0 }), true);
    expect(loanSync.recalculateLoanRecords).not.toHaveBeenCalled();
    expect(loanSync.editAssociatedLoanTransaction).not.toHaveBeenCalled();
    expect(await loans.findById('l1')).toBeNull();
  });

  it('removeLoan deletes its transactions and the loan', async () => {
    await loans.save(loan());
    await removeLoan(loan());
    expect(loanSync.deleteAssociatedLoanTransactions).toHaveBeenCalledWith('l1', TX);
    expect(await loans.findById('l1')).toBeNull();
  });

  it('reorderLoans numbers the loans by position', async () => {
    await loans.saveMany([
      loan({ id: 'a', orderNum: 0 }),
      loan({ id: 'b', orderNum: 1 }),
      loan({ id: 'c', orderNum: 2 }),
    ]);
    await reorderLoans([loan({ id: 'c' }), loan({ id: 'a' }), loan({ id: 'b' })]);
    expect((await loans.findAll()).map((it) => [it.id, it.orderNum, it.isSynced])).toEqual([
      ['c', 0, false],
      ['a', 1, false],
      ['b', 2, false],
    ]);
  });

  it('createLoanRecord saves a trimmed record; a non-positive amount is not saved', async () => {
    expect(await createLoanRecord('l1', newRecord({ amount: 0 }))).toBeNull();
    const id = await createLoanRecord('l1', newRecord({ convertedAmount: 90, interest: true }));
    expect(await loanRecords.findById(id ?? '')).toEqual({
      loanId: 'l1',
      amount: 100,
      note: 'paid back',
      dateTime: Instant.ofEpochMilli(1_700_000_000_000),
      interest: true,
      accountId: 'a1',
      convertedAmount: 90,
      loanRecordType: LoanRecordType.DECREASE,
      isSynced: false,
      isDeleted: false,
      id,
    });
  });

  it('addLoanRecord stores the converted amount and creates the record transaction with it', async () => {
    const l = loan({ accountId: 'a9' });
    const data = newRecord();
    await addLoanRecord(l, data);
    expect(loanSync.convertedAmountForNewRecord).toHaveBeenCalledWith(data, 'a9');
    const [saved] = await loanRecords.findAllByLoanId('l1');
    expect(saved?.convertedAmount).toBe(42);
    expect(loanSync.createAssociatedLoanRecordTransaction).toHaveBeenCalledWith(
      l,
      saved?.id,
      { ...data, convertedAmount: 42 },
      TX,
    );
  });

  it('editLoanRecord recomputes the converted amount, syncs the transaction with the edited record, saves', async () => {
    const l = loan({ accountId: 'a9' });
    const original = record();
    const edited = record({ amount: 300, note: 'more' });
    await editLoanRecord(l, {
      newLoanRecord: edited,
      originalLoanRecord: original,
      createLoanRecordTransaction: false,
      reCalculateLoanAmount: true,
    });
    expect(loanSync.convertedAmountForEditedRecord).toHaveBeenCalledWith('a9', edited, original, true);
    expect(loanSync.editAssociatedLoanRecordTransaction).toHaveBeenCalledWith(l, edited, false, TX);
    expect(await loanRecords.findById('r1')).toEqual({ ...edited, convertedAmount: 7, isSynced: false });
  });

  it('an edited record with an amount that is not positive writes nothing, not even its transaction', async () => {
    await editLoanRecord(loan(), {
      newLoanRecord: record({ amount: 0 }),
      originalLoanRecord: record(),
      createLoanRecordTransaction: true,
      reCalculateLoanAmount: false,
    });
    expect(loanSync.editAssociatedLoanRecordTransaction).not.toHaveBeenCalled();
    expect(await loanRecords.findById('r1')).toBeNull();
  });

  it('removeLoanRecord deletes the record and its transaction', async () => {
    await loanRecords.save(record());
    await removeLoanRecord(record());
    expect(await loanRecords.findById('r1')).toBeNull();
    expect(loanSync.deleteAssociatedLoanRecordTransaction).toHaveBeenCalledWith('r1', TX);
  });
});
