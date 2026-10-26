import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryFirst } from '@fern/core/db/database';
import * as loanRecords from './loanRecords';
import * as loans from './loans';
import { LoanType } from './loans';
import { LoanRecordType, type LoanRecord } from './loanRecords';

const at = (ms: number) => Instant.ofEpochMilli(ms);

const record = (overrides: Partial<LoanRecord> = {}): LoanRecord => ({
  loanId: 'loan',
  amount: 10,
  note: null,
  dateTime: at(1_700_000_000_000),
  interest: false,
  accountId: null,
  convertedAmount: null,
  loanRecordType: LoanRecordType.DECREASE,
  isSynced: false,
  isDeleted: false,
  id: 'r1',
  ...overrides,
});

describe('loanRecords data', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a record; dateTime is an Instant column (epoch millis)', async () => {
    const r = record({
      note: 'n',
      interest: true,
      accountId: 'acc',
      convertedAmount: 9.5,
      loanRecordType: LoanRecordType.INCREASE,
    });
    await loanRecords.save(r);
    expect(await loanRecords.findById('r1')).toEqual(r);
    expect(await queryFirst('SELECT dateTime, interest, loanRecordType FROM loan_records')).toEqual({
      dateTime: 1_700_000_000_000,
      interest: 1,
      loanRecordType: 'INCREASE',
    });
    expect(await loanRecords.findById('x')).toBeNull();
  });

  it('keeps null columns null', async () => {
    await loanRecords.save(record());
    const found = await loanRecords.findById('r1');
    expect(found?.note).toBeNull();
    expect(found?.accountId).toBeNull();
    expect(found?.convertedAmount).toBeNull();
  });

  it('findAll / findAllByLoanId skip deleted records and order by dateTime DESC', async () => {
    await loanRecords.saveMany([
      record({ id: 'a', dateTime: at(1000) }),
      record({ id: 'b', dateTime: at(3000) }),
      record({ id: 'c', dateTime: at(2000), loanId: 'other' }),
      record({ id: 'd', dateTime: at(4000), isDeleted: true }),
    ]);
    expect((await loanRecords.findAll()).map((it) => it.id)).toEqual(['b', 'c', 'a']);
    expect((await loanRecords.findAllByLoanId('loan')).map((it) => it.id)).toEqual(['b', 'a']);
  });

  it('findAllByAccountId: the (not deleted) records on an account of (not deleted) loans', async () => {
    const loan = (id: string, isDeleted = false) => ({
      name: id,
      amount: 1,
      type: LoanType.LEND,
      color: 0,
      icon: null,
      orderNum: 0,
      accountId: null,
      note: null,
      isSynced: false,
      isDeleted,
      dateTime: null,
      id,
    });
    await loans.saveMany([loan('loan'), loan('gone', true)]);
    await loanRecords.saveMany([
      record({ id: 'a', accountId: 'acc', dateTime: at(1000) }),
      record({ id: 'b', accountId: 'acc', dateTime: at(3000) }),
      record({ id: 'c', accountId: 'other' }),
      record({ id: 'd', accountId: 'acc', isDeleted: true }),
      record({ id: 'e', accountId: 'acc', loanId: 'gone' }),
      record({ id: 'f', accountId: 'acc', loanId: 'missing' }),
    ]);
    expect((await loanRecords.findAllByAccountId('acc')).map((it) => it.id)).toEqual(['b', 'a']);
  });

  it('findByIsSyncedAndIsDeleted filters both flags', async () => {
    await loanRecords.saveMany([
      record({ id: 'a', isSynced: true }),
      record({ id: 'b' }),
      record({ id: 'c', isDeleted: true }),
    ]);
    expect((await loanRecords.findByIsSyncedAndIsDeleted(true)).map((it) => it.id)).toEqual(['a']);
    expect((await loanRecords.findByIsSyncedAndIsDeleted(false, true)).map((it) => it.id)).toEqual(['c']);
  });

  it('upserts and deletes', async () => {
    await loanRecords.saveMany([record({ id: 'a' }), record({ id: 'b' })]);
    await loanRecords.save(record({ id: 'a', amount: 99 }));
    expect((await loanRecords.findById('a'))?.amount).toBe(99);
    await loanRecords.deleteById('a');
    expect((await loanRecords.findAll()).map((it) => it.id)).toEqual(['b']);
    await loanRecords.deleteAll();
    expect(await loanRecords.findAll()).toEqual([]);
  });

  it('a missing loanRecordType reads as DECREASE', async () => {
    const row = loanRecords.toLoanRecordRow(record());
    expect(loanRecords.toLoanRecord({ ...row, loanRecordType: null as unknown as string }).loanRecordType).toBe(
      LoanRecordType.DECREASE,
    );
  });
});
