import * as Effect from 'effect/Effect';
import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { queryFirst } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as loanRecords from './loanRecords';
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
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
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

  it('reads the same as the old LoanRecordDao', async () => {
    await loanRecords.saveMany([
      record({ id: 'a', dateTime: at(1000), convertedAmount: 3 }),
      record({ id: 'b', dateTime: at(2000), interest: true }),
    ]);
    const old = await Effect.runPromise(db.loanRecordDao.findAllByLoanId('loan'));
    const now = await loanRecords.findAllByLoanId('loan');
    expect(old.map((it) => ({ ...it, dateTime: it.dateTime.toEpochMilli() }))).toEqual(
      now.map((it) => ({ ...it, dateTime: it.dateTime.toEpochMilli() })),
    );
  });
});
