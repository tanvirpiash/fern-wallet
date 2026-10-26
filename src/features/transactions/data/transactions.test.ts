import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryFirst } from '@fern/core/db/database';
import * as transactions from './transactions';
import { TransactionType, type Transaction } from './transactions';

const at = (ms: number) => Instant.ofEpochMilli(ms);
const { INCOME, EXPENSE, TRANSFER } = TransactionType;

const tx = (id: string, overrides: Partial<Transaction> = {}): Transaction => ({
  accountId: 'acc1',
  type: EXPENSE,
  amount: 10,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: null,
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: null,
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id,
  ...overrides,
});

/**
 * t1..t8: happened (dateTime) and planned (dueDate, no dateTime) transactions over two accounts, one category, a
 * recurring rule and a loan; t6 is (soft) deleted.
 */
const FIXTURE: readonly Transaction[] = [
  tx('t1', { categoryId: 'cat1', dateTime: at(1000), title: 'Coffee shop' }),
  tx('t2', { type: INCOME, amount: 100, dateTime: at(3000), title: 'Salary' }),
  tx('t3', { type: TRANSFER, toAccountId: 'acc2', toAmount: 5, dateTime: at(2000) }),
  tx('t4', { accountId: 'acc2', categoryId: 'cat1', dueDate: at(5000), recurringRuleId: 'rr' }),
  tx('t5', { dueDate: at(4000), recurringRuleId: 'rr' }),
  tx('t6', { categoryId: 'cat1', dateTime: at(2500), isDeleted: true }),
  tx('t7', {
    type: INCOME,
    accountId: 'acc2',
    categoryId: 'cat1',
    dateTime: at(1500),
    dueDate: at(1400),
    recurringRuleId: 'rr',
    loanId: 'loan',
    title: 'coffee beans',
  }),
  tx('t8', { accountId: 'acc2', dateTime: at(500), loanId: 'loan', loanRecordId: 'rec', isSynced: true }),
];

const ids = (list: readonly Transaction[]) => list.map((it) => it.id);

describe('transactions data', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  describe('mapping', () => {
    it('round-trips every column (Instant columns as epoch millis, booleans as 0/1)', async () => {
      const t = tx('full', {
        type: TRANSFER,
        amount: 12.34,
        toAccountId: 'acc2',
        toAmount: 11.5,
        title: 'title',
        description: 'desc',
        dateTime: at(1_700_000_000_123),
        categoryId: 'cat',
        dueDate: at(1_700_000_100_000),
        recurringRuleId: 'rr',
        paidForDateTime: at(1_699_000_000_000),
        attachmentUrl: 'file://x',
        loanId: 'loan',
        loanRecordId: 'rec',
        isSynced: true,
        isDeleted: true,
      });
      await transactions.save(t);
      expect(await transactions.findById('full')).toEqual(t);
      expect(await queryFirst('SELECT type, dateTime, dueDate, paidForDateTime, isSynced FROM transactions')).toEqual({
        type: 'TRANSFER',
        dateTime: 1_700_000_000_123,
        dueDate: 1_700_000_100_000,
        paidForDateTime: 1_699_000_000_000,
        isSynced: 1,
      });
    });

    it('keeps null columns null', async () => {
      await transactions.save(tx('n'));
      expect(await transactions.findById('n')).toEqual(tx('n'));
      expect(await transactions.findById('missing')).toBeNull();
    });

    it('save upserts by id', async () => {
      await transactions.save(tx('a', { amount: 1 }));
      await transactions.save(tx('a', { amount: 2, title: 'x' }));
      expect(await transactions.findAll()).toEqual([tx('a', { amount: 2, title: 'x' })]);
    });
  });

  describe('queries', () => {
    beforeEach(async () => {
      await transactions.saveMany(FIXTURE);
    });

    it('findAll: not deleted, dateTime DESC (planned last), then dueDate ASC', async () => {
      expect(ids(await transactions.findAll())).toEqual(['t2', 't3', 't7', 't1', 't8', 't5', 't4']);
      expect(await transactions.findAll_LIMIT_1()).toHaveLength(1);
    });

    it('by type / account / transfers', async () => {
      expect(ids(await transactions.findAllByType(INCOME))).toEqual(['t2', 't7']);
      expect(ids(await transactions.findAllByTypeAndAccount(INCOME, 'acc2'))).toEqual(['t7']);
      expect(ids(await transactions.findAllByTypeAndAccountBetween(EXPENSE, 'acc2', at(0), at(1000)))).toEqual(['t8']);
      expect(ids(await transactions.findAllTransfersToAccount('acc2'))).toEqual(['t3']);
      expect(await transactions.findAllTransfersToAccount('acc2', EXPENSE)).toEqual([]);
      expect(ids(await transactions.findAllTransfersToAccountBetween('acc2', at(2000), at(2000)))).toEqual(['t3']);
      expect(await transactions.findAllTransfersToAccountBetween('acc2', at(2001), at(9000))).toEqual([]);
      expect(ids(await transactions.findAllByAccount('acc2'))).toEqual(['t7', 't8', 't4']);
    });

    it('between (inclusive bounds, planned transactions excluded)', async () => {
      expect(ids(await transactions.findAllBetween(at(1000), at(2000)))).toEqual(['t3', 't7', 't1']);
      expect(ids(await transactions.findAllByAccountAndBetween('acc1', at(0), at(9000)))).toEqual(['t2', 't3', 't1']);
      expect(ids(await transactions.findAllByCategoryAndBetween('cat1', at(0), at(9000)))).toEqual(['t7', 't1']);
      expect(ids(await transactions.findAllUnspecifiedAndBetween(at(0), at(9000)))).toEqual(['t2', 't3', 't8']);
      expect(ids(await transactions.findAllByCategoryAndTypeAndBetween('cat1', INCOME, at(0), at(9000)))).toEqual([
        't7',
      ]);
      expect(ids(await transactions.findAllUnspecifiedAndTypeAndBetween(EXPENSE, at(0), at(9000)))).toEqual(['t8']);
      expect(ids(await transactions.findAllTransfersToAccountAndBetween('acc2', at(0), at(9000)))).toEqual(['t3']);
      expect(ids(await transactions.findAllBetweenAndType(at(0), at(9000), INCOME))).toEqual(['t2', 't7']);
      expect(ids(await transactions.findAllBetweenAndRecurringRuleId(at(0), at(9000), 'rr'))).toEqual(['t7']);
    });

    it('due between', async () => {
      expect(ids(await transactions.findAllDueToBetween(at(0), at(9000)))).toEqual(['t7', 't5', 't4']);
      expect(ids(await transactions.findAllDueToBetween(at(4000), at(4999)))).toEqual(['t5']);
      expect(ids(await transactions.findAllDueToBetweenByCategory(at(0), at(9000), 'cat1'))).toEqual(['t7', 't4']);
      expect(ids(await transactions.findAllDueToBetweenByCategoryUnspecified(at(0), at(9000)))).toEqual(['t5']);
      expect(ids(await transactions.findAllDueToBetweenByAccount(at(0), at(9000), 'acc1'))).toEqual(['t5']);
    });

    it('by recurring rule, category, ids, sync flags', async () => {
      // dateTime DESC: the happened one first, then the planned ones (no tie-break between them)
      const byRule = ids(await transactions.findAllByRecurringRuleId('rr'));
      expect(byRule[0]).toBe('t7');
      expect(byRule.slice(1).sort()).toEqual(['t4', 't5']);
      expect(ids(await transactions.findByIds(['t1', 't6'])).sort()).toEqual(['t1', 't6']);
      expect(await transactions.findByIds([])).toEqual([]);
      expect(ids(await transactions.findByIsSyncedAndIsDeleted(true))).toEqual(['t8']);
      expect(ids(await transactions.findByIsSyncedAndIsDeleted(false, true))).toEqual(['t6']);
    });

    it('counts and title usages (one row per stored title; LIKE is case-insensitive)', async () => {
      expect(await transactions.countHappenedTransactions()).toBe(5);
      const titles = (usages: readonly transactions.TitleUsage[]) => usages.map((it) => [it.title, it.uses]).sort();
      expect(titles(await transactions.titleUsagesStartingWith('COFFEE'))).toEqual([
        ['Coffee shop', 1],
        ['coffee beans', 1],
      ]);
      expect(titles(await transactions.titleUsagesStartingWith('Sal'))).toEqual([['Salary', 1]]);
      expect(titles(await transactions.titleUsagesInCategory('cat1'))).toEqual([
        ['Coffee shop', 1],
        ['coffee beans', 1],
      ]);
      expect(titles(await transactions.titleUsagesInAccount('acc1'))).toEqual([
        ['Coffee shop', 1],
        ['Salary', 1],
      ]);
      expect(await transactions.titleUsagesStartingWith('nothing')).toEqual([]);
    });

    it('loan transactions', async () => {
      expect((await transactions.findLoanTransaction('loan'))?.id).toBe('t7');
      expect((await transactions.findLoanRecordTransaction('rec'))?.id).toBe('t8');
      expect(await transactions.findLoanRecordTransaction('nope')).toBeNull();
      expect(ids(await transactions.findAllByLoanId('loan')).sort()).toEqual(['t7', 't8']);
    });

    it('deletedByRecurringRuleIdAndNoDateTime deletes only the planned ones', async () => {
      await transactions.deletedByRecurringRuleIdAndNoDateTime('rr');
      expect(ids(await transactions.findAllByRecurringRuleId('rr'))).toEqual(['t7']);
    });

    it('deleteById / deleteAllByAccountId / deleteAll', async () => {
      await transactions.deleteById('t1');
      expect(await transactions.findById('t1')).toBeNull();
      await transactions.deleteAllByAccountId('acc2');
      expect(ids(await transactions.findAll())).toEqual(['t2', 't3', 't5']);
      await transactions.deleteAll();
      expect(await transactions.findByIds(['t6'])).toEqual([]);
    });
  });
});
