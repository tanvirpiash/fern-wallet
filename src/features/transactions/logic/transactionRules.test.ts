/**
 * Characterization of the transaction rules / repository reads (domain pass D2a) on realistic data sets.
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared every read / write with the old
 * `TransactionRepository` + `TransactionMapper` (real app runtime) — all equal. The snapshots
 * (`__snapshots__/transactionRules.test.ts.snap`, inline ones below) were recorded from the unchanged new functions
 * right after; they are the golden output of the old repository. The remaining "adapter" tests check the thin
 * `TransactionRepository` / `TransactionMapper` adapters the legacy Acts still use against the new functions.
 */
import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import type { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, DATA_SETS, INVALID_ROWS, MULTI_CURRENCY, seed, TAGGED, trn } from '../../../../test/repositoryDataSets';
import { runLegacy } from '@ivy/core/legacy';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import { AccountId } from '@ivy/data/model/Account';
import { CategoryId } from '@ivy/data/model/Category';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { toDomainTransactions } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as table from '../data/transactions';
import {
  allTransactionTagIds,
  findAllByLoanId,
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

// the adapters aren't in the app layer any more (no new code calls them): built from their own layer
const old = <A>(f: (repository: TransactionRepository) => Effect.Effect<A>): Promise<A> =>
  runLegacy(Effect.provide(TransactionRepository.Tag.use(f), TransactionRepository.layer));
const mapper = <A>(f: (mapper: TransactionMapper) => Effect.Effect<A>): Promise<A> =>
  runLegacy(Effect.provide(TransactionMapper.Tag.use(f), TransactionMapper.layer));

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

describe('transaction rules (TransactionRepository / TransactionMapper)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('every repository read (golden)', async () => {
      const reads: Record<string, string[] | Record<string, string[]>> = {};
      const one = (t: Transaction | null) => (t != null ? lines([t]) : []);
      const ids = [...set.transactions.map((it) => it.id), 'missing'];
      reads['findAll'] = lines(await findAllTransactions());
      reads['findAll tags'] = Object.fromEntries(await allTransactionTagIds());
      for (const id of ids) reads[`findById ${id}`] = one(await findTransaction(id));
      reads['findByIds'] = lines(await findTransactionsByIds(ids));
      reads['findByIds tags'] = Object.fromEntries(await transactionTagIds(ids));
      for (const [name, from, to] of [
        ['all', FROM, TO],
        ['narrow', NARROW_FROM, NARROW_TO],
      ] as const) {
        const rows = await findTransactionsBetween(from, to);
        reads[`${name} findAllBetween`] = lines(rows);
        reads[`${name} findAllBetween tags`] = Object.fromEntries(await transactionTagIds(rows.map((it) => it.id)));
        reads[`${name} findAllDueToBetween`] = lines(await findDueBetween(from, to));
        reads[`${name} findAllUnspecifiedAndBetween`] = lines(await findUnspecifiedAndBetween(from, to));
        reads[`${name} findAllDueToBetweenByCategoryUnspecified`] = lines(
          await findDueBetweenByCategoryUnspecified(from, to),
        );
        for (const type of [INCOME, EXPENSE, TRANSFER]) {
          reads[`${name} findAllUnspecifiedAndTypeAndBetween ${type}`] = lines(
            await findUnspecifiedAndTypeAndBetween(type, from, to),
          );
        }
        for (const { id } of set.accounts) {
          reads[`${name} findAllByAccountAndBetween ${id}`] = lines(await findByAccountAndBetween(id, from, to));
          reads[`${name} findAllToAccountAndBetween ${id}`] = lines(await findToAccountAndBetween(id, from, to));
          reads[`${name} findAllDueToBetweenByAccount ${id}`] = lines(await findDueBetweenByAccount(from, to, id));
        }
        for (const { id } of [...set.categories, { id: 'missing' }]) {
          reads[`${name} findAllByCategoryAndBetween ${id}`] = lines(await findByCategoryAndBetween(id, from, to));
          reads[`${name} findAllDueToBetweenByCategory ${id}`] = lines(await findDueBetweenByCategory(from, to, id));
          for (const type of [INCOME, EXPENSE, TRANSFER]) {
            reads[`${name} findAllByCategoryAndTypeAndBetween ${id} ${type}`] = lines(
              await findByCategoryAndTypeAndBetween(id, type, from, to),
            );
          }
        }
      }
      for (const { id } of set.accounts) {
        reads[`findAllIncomeByAccount ${id}`] = lines(await findIncomeByAccount(id));
        reads[`findAllExpenseByAccount ${id}`] = lines(await findExpensesByAccount(id));
        reads[`findAllTransferByAccount ${id}`] = lines(await findTransfersByAccount(id));
        reads[`findAllTransfersToAccount ${id}`] = lines(await findTransfersToAccount(id));
      }
      for (const rule of ['rule1', 'rule2', 'missing']) {
        reads[`findAllByRecurringRuleId ${rule}`] = lines(await findByRecurringRuleId(rule));
      }
      for (const loan of ['loan1', 'missing']) {
        reads[`findAllByLoanId ${loan}`] = lines(await findAllByLoanId(loan));
        reads[`findLoanTransaction ${loan}`] = one(await findLoanTransaction(loan));
      }
      for (const record of ['record1', 'missing']) {
        reads[`findLoanRecordTransaction ${record}`] = one(await findLoanRecordTransaction(record));
      }
      expect(reads).toMatchSnapshot();
    });

    it('adapter: the TransactionRepository reads the legacy code uses', async () => {
      const domain = (rows: readonly Transaction[], tags?: ReadonlyMap<string, readonly string[]>) =>
        toDomainTransactions(rows, tags);
      expect(await old((r) => r.findAll())).toEqual(
        await domain(await findAllTransactions(), await allTransactionTagIds()),
      );
      const rows = await findTransactionsBetween(FROM, TO);
      expect(await old((r) => r.findAllBetween(FROM, TO))).toEqual(
        await domain(rows, await transactionTagIds(rows.map((it) => it.id))),
      );
      expect(await old((r) => r.findAllDueToBetween(FROM, TO))).toEqual(await domain(await findDueBetween(FROM, TO)));
      expect(await old((r) => r.findAllUnspecifiedAndBetween(FROM, TO))).toEqual(
        await domain(await findUnspecifiedAndBetween(FROM, TO)),
      );
      expect(await old((r) => r.findAllDueToBetweenByCategoryUnspecified(FROM, TO))).toEqual(
        await domain(await findDueBetweenByCategoryUnspecified(FROM, TO)),
      );
      expect(await old((r) => r.findAllUnspecifiedAndTypeAndBetween(EXPENSE, FROM, TO))).toEqual(
        await domain(await findUnspecifiedAndTypeAndBetween(EXPENSE, FROM, TO)),
      );
      for (const { id } of set.accounts) {
        expect(await old((r) => r.findAllByAccountAndBetween(AccountId(id), FROM, TO))).toEqual(
          await domain(await findByAccountAndBetween(id, FROM, TO)),
        );
        expect(await old((r) => r.findAllToAccountAndBetween(AccountId(id), FROM, TO))).toEqual(
          await domain(await findToAccountAndBetween(id, FROM, TO)),
        );
        expect(await old((r) => r.findAllDueToBetweenByAccount(FROM, TO, AccountId(id)))).toEqual(
          await domain(await findDueBetweenByAccount(FROM, TO, id)),
        );
      }
      for (const { id } of set.categories) {
        expect(await old((r) => r.findAllByCategoryAndBetween(id, FROM, TO))).toEqual(
          await domain(await findByCategoryAndBetween(id, FROM, TO)),
        );
        expect(await old((r) => r.findAllDueToBetweenByCategory(FROM, TO, CategoryId(id)))).toEqual(
          await domain(await findDueBetweenByCategory(FROM, TO, id)),
        );
        expect(await old((r) => r.findAllByCategoryAndTypeAndBetween(id, INCOME, FROM, TO))).toEqual(
          await domain(await findByCategoryAndTypeAndBetween(id, INCOME, FROM, TO)),
        );
      }
      expect(await old((r) => r.findAllByRecurringRuleId('rule1'))).toEqual(
        await domain(await findByRecurringRuleId('rule1')),
      );
    });

    it('adapter: TransactionMapper.toDomain of every row (deleted ones too) ≡ repositoryForm', async () => {
      for (const row of set.transactions) {
        const expected = Result.getOrNull(await mapper((m) => m.toDomain(row as TransactionEntity)));
        const form = await repositoryForm(row);
        expect(form != null ? (await toDomainTransactions([form]))[0] : null).toEqual(expected);
      }
    });

    it('adapter: save(toDomain(row)) writes the same row as writeTransaction(row)', async () => {
      for (const row of set.transactions) {
        const copy = { ...row, id: `${row.id}-copy` };
        const viaOld = Result.getOrNull(await mapper((m) => m.toDomain(copy as TransactionEntity)));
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
