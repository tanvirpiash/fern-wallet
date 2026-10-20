import * as Effect from 'effect/Effect';
import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { queryFirst } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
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

type Comparable = Pick<Transaction, 'dateTime' | 'dueDate' | 'paidForDateTime'> | TransactionEntity;
/** Instants → epoch millis, so old (Room adapter) and new rows compare structurally. */
const norm = (list: readonly Comparable[]) =>
  list.map((it) => ({
    ...it,
    dateTime: it.dateTime?.toEpochMilli() ?? null,
    dueDate: it.dueDate?.toEpochMilli() ?? null,
    paidForDateTime: it.paidForDateTime?.toEpochMilli() ?? null,
  }));

describe('transactions data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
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
      expect(ids(await transactions.findAllToAccountAndBetween('acc2', at(0), at(9000)))).toEqual(['t3']);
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
      expect(ids(await transactions.findAllByCategory('cat1'))).toEqual(['t7', 't1', 't4']);
      expect(ids(await transactions.findByIds(['t1', 't6'])).sort()).toEqual(['t1', 't6']);
      expect(await transactions.findByIds([])).toEqual([]);
      expect(ids(await transactions.findByIsSyncedAndIsDeleted(true))).toEqual(['t8']);
      expect(ids(await transactions.findByIsSyncedAndIsDeleted(false, true))).toEqual(['t6']);
    });

    it('counts and title patterns (LIKE is case-insensitive)', async () => {
      expect(await transactions.countHappenedTransactions()).toBe(5);
      expect(ids(await transactions.findAllByTitleMatchingPattern('%coffee%')).sort()).toEqual(['t1', 't7']);
      expect(await transactions.countByTitleMatchingPattern('%coffee%')).toBe(2);
      expect(await transactions.countByTitleMatchingPattern('Sal%')).toBe(1);
      expect(await transactions.countByTitleMatchingPatternAndCategoryId('%coffee%', 'cat1')).toBe(2);
      expect(await transactions.countByTitleMatchingPatternAndAccountId('%coffee%', 'acc1')).toBe(1);
      expect(await transactions.countByTitleMatchingPatternAndAccountId('%nothing%', 'acc1')).toBe(0);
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

    it('reads the same as the old TransactionDao', async () => {
      const dao = db.transactionDao;
      const [s, e] = [at(0), at(9000)];
      const cases: [string, Promise<Transaction[]>, Effect.Effect<TransactionEntity[]>][] = [
        ['findAll', transactions.findAll(), dao.findAll()],
        ['findAllByType', transactions.findAllByType(EXPENSE), dao.findAllByType(EXPENSE)],
        [
          'findAllByTypeAndAccount',
          transactions.findAllByTypeAndAccount(EXPENSE, 'acc1'),
          dao.findAllByTypeAndAccount(EXPENSE, 'acc1'),
        ],
        [
          'findAllByTypeAndAccountBetween',
          transactions.findAllByTypeAndAccountBetween(INCOME, 'acc1', s, e),
          dao.findAllByTypeAndAccountBetween(INCOME, 'acc1', s, e),
        ],
        [
          'findAllTransfersToAccount',
          transactions.findAllTransfersToAccount('acc2'),
          dao.findAllTransfersToAccount('acc2'),
        ],
        [
          'findAllTransfersToAccountBetween',
          transactions.findAllTransfersToAccountBetween('acc2', s, e),
          dao.findAllTransfersToAccountBetween('acc2', s, e),
        ],
        ['findAllBetween', transactions.findAllBetween(s, e), dao.findAllBetween(s, e)],
        [
          'findAllByAccountAndBetween',
          transactions.findAllByAccountAndBetween('acc2', s, e),
          dao.findAllByAccountAndBetween('acc2', s, e),
        ],
        [
          'findAllByCategoryAndBetween',
          transactions.findAllByCategoryAndBetween('cat1', s, e),
          dao.findAllByCategoryAndBetween('cat1', s, e),
        ],
        [
          'findAllUnspecifiedAndBetween',
          transactions.findAllUnspecifiedAndBetween(s, e),
          dao.findAllUnspecifiedAndBetween(s, e),
        ],
        [
          'findAllByCategoryAndTypeAndBetween',
          transactions.findAllByCategoryAndTypeAndBetween('cat1', EXPENSE, s, e),
          dao.findAllByCategoryAndTypeAndBetween('cat1', EXPENSE, s, e),
        ],
        [
          'findAllUnspecifiedAndTypeAndBetween',
          transactions.findAllUnspecifiedAndTypeAndBetween(INCOME, s, e),
          dao.findAllUnspecifiedAndTypeAndBetween(INCOME, s, e),
        ],
        [
          'findAllToAccountAndBetween',
          transactions.findAllToAccountAndBetween('acc2', s, e),
          dao.findAllToAccountAndBetween('acc2', s, e),
        ],
        ['findAllDueToBetween', transactions.findAllDueToBetween(s, e), dao.findAllDueToBetween(s, e)],
        [
          'findAllDueToBetweenByCategory',
          transactions.findAllDueToBetweenByCategory(s, e, 'cat1'),
          dao.findAllDueToBetweenByCategory(s, e, 'cat1'),
        ],
        [
          'findAllDueToBetweenByCategoryUnspecified',
          transactions.findAllDueToBetweenByCategoryUnspecified(s, e),
          dao.findAllDueToBetweenByCategoryUnspecified(s, e),
        ],
        [
          'findAllDueToBetweenByAccount',
          transactions.findAllDueToBetweenByAccount(s, e, 'acc2'),
          dao.findAllDueToBetweenByAccount(s, e, 'acc2'),
        ],
        ['findAllByRecurringRuleId', transactions.findAllByRecurringRuleId('rr'), dao.findAllByRecurringRuleId('rr')],
        [
          'findAllBetweenAndType',
          transactions.findAllBetweenAndType(s, e, INCOME),
          dao.findAllBetweenAndType(s, e, INCOME),
        ],
        [
          'findAllBetweenAndRecurringRuleId',
          transactions.findAllBetweenAndRecurringRuleId(s, e, 'rr'),
          dao.findAllBetweenAndRecurringRuleId(s, e, 'rr'),
        ],
        ['findByIds', transactions.findByIds(['t1', 't6', 't8']), dao.findByIds(['t1', 't6', 't8'])],
        [
          'findByIsSyncedAndIsDeleted',
          transactions.findByIsSyncedAndIsDeleted(false),
          dao.findByIsSyncedAndIsDeleted(false),
        ],
        [
          'findAllByTitleMatchingPattern',
          transactions.findAllByTitleMatchingPattern('%coffee%'),
          dao.findAllByTitleMatchingPattern('%coffee%'),
        ],
        ['findAllByCategory', transactions.findAllByCategory('cat1'), dao.findAllByCategory('cat1')],
        ['findAllByAccount', transactions.findAllByAccount('acc1'), dao.findAllByAccount('acc1')],
        ['findAllByLoanId', transactions.findAllByLoanId('loan'), dao.findAllByLoanId('loan')],
      ];
      for (const [name, now, old] of cases) {
        expect(norm(await now), name).toEqual(norm(await Effect.runPromise(old)));
      }

      const one = async (now: Promise<Transaction | null>, old: Effect.Effect<TransactionEntity | null>) => {
        const [a, b] = [await now, await Effect.runPromise(old)];
        return [a == null ? null : norm([a]), b == null ? null : norm([b])];
      };
      const [a1, b1] = await one(transactions.findById('t7'), dao.findById('t7'));
      expect(a1).toEqual(b1);
      const [a2, b2] = await one(transactions.findLoanTransaction('loan'), dao.findLoanTransaction('loan'));
      expect(a2).toEqual(b2);
      const [a3, b3] = await one(transactions.findLoanRecordTransaction('rec'), dao.findLoanRecordTransaction('rec'));
      expect(a3).toEqual(b3);

      expect(await transactions.countHappenedTransactions()).toBe(
        await Effect.runPromise(dao.countHappenedTransactions()),
      );
      expect(await transactions.countByTitleMatchingPattern('%e%')).toBe(
        await Effect.runPromise(dao.countByTitleMatchingPattern('%e%')),
      );
      expect(await transactions.countByTitleMatchingPatternAndCategoryId('%e%', 'cat1')).toBe(
        await Effect.runPromise(dao.countByTitleMatchingPatternAndCategoryId('%e%', 'cat1')),
      );
      expect(await transactions.countByTitleMatchingPatternAndAccountId('%e%', 'acc1')).toBe(
        await Effect.runPromise(dao.countByTitleMatchingPatternAndAccountId('%e%', 'acc1')),
      );
    });

    it('rows written by the old WriteTransactionDao read back identically', async () => {
      await transactions.deleteAll();
      const entities = await Effect.runPromise(db.transactionDao.findAll());
      expect(entities).toEqual([]);
      // write through the old DAO, read through the new module
      const fixtureAsEntities = FIXTURE as unknown as TransactionEntity[];
      await Effect.runPromise(db.writeTransactionDao.saveMany(fixtureAsEntities));
      expect(norm(await transactions.findByIds(ids(FIXTURE)))).toEqual(
        norm(await Effect.runPromise(db.transactionDao.findByIds(ids(FIXTURE)))),
      );
    });
  });
});
