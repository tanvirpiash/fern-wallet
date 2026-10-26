import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryFirst } from '@fern/core/db/database';
import * as loanRecords from './loanRecords';
import { LoanRecordType } from './loanRecords';
import * as loans from './loans';
import { LoanType, type Loan } from './loans';

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  name: 'Car',
  amount: 1000,
  type: LoanType.BORROW,
  color: 0,
  icon: null,
  orderNum: 0,
  accountId: null,
  note: null,
  isSynced: false,
  isDeleted: false,
  dateTime: null,
  id: 'l1',
  ...overrides,
});

describe('loans data', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips a loan; dateTime is a UTC-based LocalDateTime column', async () => {
    const dateTime = LocalDateTime.of(2024, 3, 15, 10, 30, 5);
    const l = loan({ type: LoanType.LEND, dateTime, accountId: 'acc', note: 'n', icon: 'car', color: 7 });
    await loans.save(l);
    const found = await loans.findById('l1');
    expect(found).toEqual(l);
    expect(found?.dateTime?.equals(dateTime)).toBe(true);
    expect(await queryFirst('SELECT dateTime, type FROM loans')).toEqual({
      dateTime: Date.UTC(2024, 2, 15, 10, 30, 5),
      type: 'LEND',
    });
  });

  it('keeps null columns null', async () => {
    await loans.save(loan());
    const found = await loans.findById('l1');
    expect(found?.dateTime).toBeNull();
    expect(found?.accountId).toBeNull();
    expect(found?.note).toBeNull();
    expect(await loans.findById('x')).toBeNull();
  });

  it('findAll skips deleted loans and orders by orderNum; findByIsSyncedAndIsDeleted', async () => {
    await loans.saveMany([
      loan({ id: 'a', orderNum: 2, isSynced: true }),
      loan({ id: 'b', orderNum: 1 }),
      loan({ id: 'c', orderNum: 0, isDeleted: true }),
    ]);
    expect((await loans.findAll()).map((it) => it.id)).toEqual(['b', 'a']);
    expect((await loans.findByIsSyncedAndIsDeleted(true)).map((it) => it.id)).toEqual(['a']);
    expect((await loans.findByIsSyncedAndIsDeleted(false, true)).map((it) => it.id)).toEqual(['c']);
  });

  it('findAllByAccountId / countByAccountId: the loans on an account or with a record on it (not deleted)', async () => {
    await loans.saveMany([
      loan({ id: 'a', orderNum: 2, accountId: 'acc' }),
      loan({ id: 'b', orderNum: 1, accountId: 'acc' }),
      loan({ id: 'c', accountId: 'acc', isDeleted: true }),
      loan({ id: 'd', accountId: 'other' }),
      loan({ id: 'e', accountId: 'other' }),
      loan({ id: 'f', accountId: null }),
    ]);
    const record = (id: string, loanId: string, accountId: string, isDeleted = false) => ({
      loanId,
      amount: 1,
      note: null,
      dateTime: Instant.ofEpochMilli(0),
      interest: false,
      accountId,
      convertedAmount: null,
      loanRecordType: LoanRecordType.DECREASE,
      isSynced: false,
      isDeleted,
      id,
    });
    await loanRecords.saveMany([
      record('r1', 'a', 'acc'), // its loan counts once
      record('r2', 'd', 'acc'), // a loan on another account with a record here
      record('r3', 'e', 'acc', true), // deleted record
      record('r4', 'c', 'acc'), // deleted loan
      record('r5', 'f', 'other'),
    ]);
    expect((await loans.findAllByAccountId('acc')).map((it) => it.id)).toEqual(['b', 'a']);
    expect(await loans.countByAccountId('acc')).toBe(3);
    expect(await loans.countByAccountId('other')).toBe(3);
    expect(await loans.countByAccountId('none')).toBe(0);
  });

  it('finds the max orderNum, upserts and deletes', async () => {
    expect(await loans.findMaxOrderNum()).toBeNull();
    await loans.saveMany([loan({ id: 'a', orderNum: 1 }), loan({ id: 'b', orderNum: 4 })]);
    await loans.save(loan({ id: 'a', orderNum: 1, amount: 5 }));
    expect((await loans.findById('a'))?.amount).toBe(5);
    expect(await loans.findMaxOrderNum()).toBe(4);
    await loans.deleteById('b');
    expect((await loans.findAll()).map((it) => it.id)).toEqual(['a']);
    await loans.deleteAll();
    expect(await loans.findAll()).toEqual([]);
  });
});
