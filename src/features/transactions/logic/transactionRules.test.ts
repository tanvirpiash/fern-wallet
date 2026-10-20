/**
 * Equivalence (domain pass D2a) of the transaction rules / reads with the old `TransactionRepository` +
 * `TransactionMapper` (through the real app runtime) on realistic data sets, and a characterization of the new
 * functions (inline snapshots, recorded after the old and new results matched).
 */
import * as Result from 'effect/Result';
import type { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, DATA_SETS, INVALID_ROWS, MULTI_CURRENCY, seed, TAGGED, trn } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import { AccountId } from '@ivy/data/model/Account';
import { CategoryId } from '@ivy/data/model/Category';
import { TransactionId, type Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { toDomainTransactions } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/transactions';
import {
  allTransactionTagIds,
  findAllTransactions,
  findByAccountAndBetween,
  findByCategoryAndBetween,
  findByCategoryAndTypeAndBetween,
  findByRecurringRuleId,
  findDueBetween,
  findDueBetweenByAccount,
  findDueBetweenByCategory,
  findDueBetweenByCategoryUnspecified,
  findExpensesByAccount,
  findIncomeByAccount,
  findLoanRecordTransaction,
  findLoanTransaction,
  findAllByLoanId,
  findToAccountAndBetween,
  findTransaction,
  findTransactionsBetween,
  findTransactionsByIds,
  findTransfersByAccount,
  findTransfersToAccount,
  findUnspecifiedAndBetween,
  findUnspecifiedAndTypeAndBetween,
  repositoryForm,
  transactionTagIds,
  TransactionType,
  writeTransaction,
  type Transaction,
} from './transactionRules';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const FROM = at('2000-01-01T00:00:00Z');
const TO = at('2100-01-01T00:00:00Z');
const NARROW_FROM = at('2022-05-10T12:00:00Z');
const NARROW_TO = at('2022-06-15T00:00:00Z');

const old = <A>(f: (repository: TransactionRepository) => import('effect/Effect').Effect<A>): Promise<A> =>
  runLegacy(TransactionRepository.Tag.use(f));

const domain = (rows: readonly Transaction[], tags?: ReadonlyMap<string, readonly string[]>) =>
  toDomainTransactions(rows, tags);

const iso = (i: Instant | null) => (i == null ? '-' : i.toString());

/** One line per transaction for the inline snapshots. */
const lines = (rows: readonly Transaction[]): string[] =>
  rows.map(
    (t) =>
      `${t.id} ${t.type} ${t.amount} ${t.accountId}` +
      (t.toAccountId != null ? `->${t.toAccountId} ${t.toAmount}` : t.toAmount != null ? ` to=${t.toAmount}` : '') +
      ` at=${iso(t.dateTime)} due=${iso(t.dueDate)}` +
      (t.title != null ? ` title=${JSON.stringify(t.title)}` : '') +
      (t.description != null ? ` desc=${JSON.stringify(t.description)}` : '') +
      (t.categoryId != null ? ` cat=${t.categoryId}` : '') +
      (t.recurringRuleId != null ? ` rule=${t.recurringRuleId}` : '') +
      (t.paidForDateTime != null ? ` paidFor=${iso(t.paidForDateTime)}` : '') +
      (t.loanId != null ? ` loan=${t.loanId}/${t.loanRecordId ?? '-'}` : '') +
      (t.attachmentUrl != null ? ` attachment=${t.attachmentUrl}` : '') +
      ` synced=${t.isSynced}`,
  );

describe('transaction rules ≡ TransactionRepository / TransactionMapper', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('findAll (tags of every association)', async () => {
      const expected = await old((r) => r.findAll());
      expect(await domain(await findAllTransactions(), await allTransactionTagIds())).toEqual(expected);
    });

    it('findById / findByIds (tags of valid tags only for findByIds)', async () => {
      const ids = [...set.transactions.map((it) => it.id), 'missing'];
      for (const id of ids) {
        const expected = await old((r) => r.findById(TransactionId(id)));
        const actual = await findTransaction(id);
        expect(actual != null ? (await domain([actual]))[0] : null).toEqual(expected);
      }
      const expected = await old((r) => r.findByIds(ids.map(TransactionId)));
      expect(await domain(await findTransactionsByIds(ids), await transactionTagIds(ids))).toEqual(expected);
    });

    it('findAllBetween (tags) and the range / due reads', async () => {
      for (const [from, to] of [
        [FROM, TO],
        [NARROW_FROM, NARROW_TO],
      ] as const) {
        const rows = await findTransactionsBetween(from, to);
        expect(await domain(rows, await transactionTagIds(rows.map((it) => it.id)))).toEqual(
          await old((r) => r.findAllBetween(from, to)),
        );
        expect(await domain(await findDueBetween(from, to))).toEqual(await old((r) => r.findAllDueToBetween(from, to)));
        expect(await domain(await findUnspecifiedAndBetween(from, to))).toEqual(
          await old((r) => r.findAllUnspecifiedAndBetween(from, to)),
        );
        expect(await domain(await findDueBetweenByCategoryUnspecified(from, to))).toEqual(
          await old((r) => r.findAllDueToBetweenByCategoryUnspecified(from, to)),
        );
        for (const type of [INCOME, EXPENSE, TRANSFER]) {
          expect(await domain(await findUnspecifiedAndTypeAndBetween(type, from, to))).toEqual(
            await old((r) => r.findAllUnspecifiedAndTypeAndBetween(type, from, to)),
          );
        }
        for (const { id } of set.accounts) {
          expect(await domain(await findByAccountAndBetween(id, from, to))).toEqual(
            await old((r) => r.findAllByAccountAndBetween(AccountId(id), from, to)),
          );
          expect(await domain(await findToAccountAndBetween(id, from, to))).toEqual(
            await old((r) => r.findAllToAccountAndBetween(AccountId(id), from, to)),
          );
          expect(await domain(await findDueBetweenByAccount(from, to, id))).toEqual(
            await old((r) => r.findAllDueToBetweenByAccount(from, to, AccountId(id))),
          );
        }
        for (const { id } of [...set.categories, { id: 'missing' }]) {
          expect(await domain(await findByCategoryAndBetween(id, from, to))).toEqual(
            await old((r) => r.findAllByCategoryAndBetween(id, from, to)),
          );
          expect(await domain(await findDueBetweenByCategory(from, to, id))).toEqual(
            await old((r) => r.findAllDueToBetweenByCategory(from, to, CategoryId(id))),
          );
          for (const type of [INCOME, EXPENSE, TRANSFER]) {
            expect(await domain(await findByCategoryAndTypeAndBetween(id, type, from, to))).toEqual(
              await old((r) => r.findAllByCategoryAndTypeAndBetween(id, type, from, to)),
            );
          }
        }
      }
    });

    it('by account / type, recurring rule, loans', async () => {
      for (const { id } of set.accounts) {
        expect(await domain(await findIncomeByAccount(id))).toEqual(
          await old((r) => r.findAllIncomeByAccount(AccountId(id))),
        );
        expect(await domain(await findExpensesByAccount(id))).toEqual(
          await old((r) => r.findAllExpenseByAccount(AccountId(id))),
        );
        expect(await domain(await findTransfersByAccount(id))).toEqual(
          await old((r) => r.findAllTransferByAccount(AccountId(id))),
        );
        expect(await domain(await findTransfersToAccount(id))).toEqual(
          await old((r) => r.findAllTransfersToAccount(AccountId(id))),
        );
      }
      for (const rule of ['rule1', 'rule2', 'missing']) {
        expect(await domain(await findByRecurringRuleId(rule))).toEqual(
          await old((r) => r.findAllByRecurringRuleId(rule)),
        );
      }
      for (const loan of ['loan1', 'missing']) {
        expect(await domain(await findAllByLoanId(loan))).toEqual(await old((r) => r.findAllByLoanId(loan)));
        const loanTrn = await findLoanTransaction(loan);
        expect(loanTrn != null ? (await domain([loanTrn]))[0] : null).toEqual(
          await old((r) => r.findLoanTransaction(loan)),
        );
      }
      for (const record of ['record1', 'missing']) {
        const recordTrn = await findLoanRecordTransaction(record);
        expect(recordTrn != null ? (await domain([recordTrn]))[0] : null).toEqual(
          await old((r) => r.findLoanRecordTransaction(record)),
        );
      }
    });

    it('mapper: toDomain of every row (deleted ones too) ≡ repositoryForm', async () => {
      for (const row of set.transactions) {
        const expected = Result.getOrNull(
          await runLegacy(TransactionMapper.Tag.use((m) => m.toDomain(row as TransactionEntity))),
        );
        const form = await repositoryForm(row);
        expect(form != null ? (await domain([form]))[0] : null).toEqual(expected);
      }
    });

    it('save(toDomain(row)) writes the same row as writeTransaction(row)', async () => {
      for (const row of set.transactions) {
        const copy = { ...row, id: `${row.id}-copy` };
        const viaOld = Result.getOrNull(
          await runLegacy(TransactionMapper.Tag.use((m) => m.toDomain(copy as TransactionEntity))),
        );
        if (viaOld != null) await old((r) => r.save(viaOld as DomainTransaction));
        const oldRow = await table.findById(copy.id);
        await table.deleteById(copy.id);
        await writeTransaction(copy);
        expect(await table.findById(copy.id)).toEqual(oldRow);
        await table.deleteById(copy.id);
      }
    });
  });

  describe('characterization', () => {
    it('multi-currency: repository form of every row', async () => {
      await seed(MULTI_CURRENCY);
      expect(lines(await findAllTransactions())).toMatchInlineSnapshot(`
        [
          "t12 EXPENSE 0.30000000000000004 eur at=2023-01-01T00:00:00Z due=- synced=true",
          "t09 EXPENSE 42 blank at=2022-05-12T00:00:00Z due=- rule=rule2 paidFor=2022-05-01T00:00:00Z synced=true",
          "t02 EXPENSE 12.5 eur at=2022-05-11T08:00:00Z due=- cat=food synced=true",
          "t01 INCOME 1500 usd at=2022-05-10T10:00:00Z due=- title="Salary" cat=food synced=true",
          "t03 TRANSFER 100 usd->eur 92.3 at=2022-05-10T10:00:00Z due=- synced=true",
          "t04 TRANSFER 50 eur->gbp 50 at=2022-05-10T10:00:00Z due=- synced=true",
          "t05 TRANSFER 20 gbp->none 20 at=2022-05-10T10:00:00Z due=- synced=true",
          "t06 TRANSFER 30 none->blank 30 at=2022-05-10T10:00:00Z due=- synced=true",
          "t10 EXPENSE 200 usd at=2022-05-10T10:00:00Z due=- title="Loan" loan=loan1/- synced=true",
          "t11 INCOME 20 usd at=2022-05-10T10:00:00Z due=- loan=loan1/record1 synced=true",
          "t08 INCOME 41 none at=- due=2022-04-01T00:00:00Z rule=rule1 synced=true",
          "t07 EXPENSE 40 gbp at=- due=2022-06-01T00:00:00Z cat=car rule=rule1 synced=true",
        ]
      `);
    });

    it('invalid rows: only the valid ones survive', async () => {
      await seed(INVALID_ROWS);
      expect(lines(await findAllTransactions())).toMatchInlineSnapshot(`
        [
          "ok EXPENSE 5 usd at=2022-05-10T10:00:00Z due=- synced=true",
          "validTransfer TRANSFER 10 usd->other 10 at=2022-05-10T10:00:00Z due=- synced=true",
          "fromDefault INCOME 1 none at=2022-05-10T10:00:00Z due=- cat=ok synced=true",
          "dueOnly EXPENSE 10 other at=- due=2030-01-01T00:00:00Z cat=blank synced=true",
        ]
      `);
      expect(await repositoryForm(trn('x', { accountId: 'usd', title: '  a  ', description: '\n' }))).toMatchObject({
        title: 'a',
        description: null,
      });
    });

    it('tagged: findAll attaches every association, findByIds only valid tags', async () => {
      await seed(TAGGED);
      expect(Object.fromEntries(await allTransactionTagIds())).toMatchInlineSnapshot(`
        {
          "notATransaction": [
            "work",
          ],
          "tx1": [
            "work",
            "home",
            "blank",
          ],
          "tx2": [
            "deleted",
            "missingTag",
          ],
          "tx3": [
            "blank",
          ],
          "tx4": [
            "sameSecond",
            "work",
          ],
        }
      `);
      expect(Object.fromEntries(await transactionTagIds(['tx1', 'tx2', 'tx3', 'tx4', 'tx5']))).toMatchInlineSnapshot(`
        {
          "tx1": [
            "home",
            "work",
          ],
          "tx2": [
            "deleted",
          ],
          "tx3": [],
          "tx4": [
            "sameSecond",
            "work",
          ],
        }
      `);
      expect(lines(await findAllTransactions())).toMatchInlineSnapshot(`
        [
          "tx2 INCOME 4 eur at=2022-05-12T10:00:00Z due=- synced=true",
          "tx1 EXPENSE 3 usd at=2022-05-10T10:00:00Z due=- cat=food synced=true",
          "tx3 TRANSFER 5 usd->eur 4.5 at=2022-05-10T10:00:00Z due=- synced=true",
          "tx4 EXPENSE 6 usd at=- due=2022-07-01T00:00:00Z synced=true",
        ]
      `);
    });
  });
});
