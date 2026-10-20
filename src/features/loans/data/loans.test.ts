import * as Effect from 'effect/Effect';
import { LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { queryFirst } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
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
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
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

  it('reads the same as the old LoanDao', async () => {
    await loans.saveMany([
      loan({ id: 'a', orderNum: 2, dateTime: LocalDateTime.of(2023, 12, 31, 23, 59) }),
      loan({ id: 'b', orderNum: 1 }),
    ]);
    const old = await Effect.runPromise(db.loanDao.findAll());
    const now = await loans.findAll();
    expect(old.map((it) => it.id)).toEqual(now.map((it) => it.id));
    expect(old[1]?.dateTime?.toString()).toBe(now[1]?.dateTime?.toString());
    expect(old.map((it) => ({ ...it, dateTime: null }))).toEqual(now.map((it) => ({ ...it, dateTime: null })));
  });
});
