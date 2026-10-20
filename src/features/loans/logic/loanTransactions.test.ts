/**
 * Equivalence of the loan ↔ transaction sync with Kotlin `LoanTransactionsLogic` (`LTLoanMapper`,
 * `LTLoanRecordMapper`, `LoanTransactionsCore`; old unit through the real app runtime, via the old bridges): every
 * call runs on an identical copy of the data set; returned values, callbacks and every table row are compared
 * exactly (same "now", same generated ids).
 */
import { Instant, LocalDateTime, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, type TableDump } from '../../../../test/tableDump';
import { resetClock, setClock } from '@ivy/core/time/clock';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { findAll as findAllAccountRows, type Account } from '@ivy/features/accounts/data/accounts';
import * as oldEdit from '@ivy/features/transactions/edit/logic/legacy';
import { findAll as findAllTransactionRows, TransactionType } from '@ivy/features/transactions/data/transactions';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { findAllByLoanId, LoanRecordType, type LoanRecord } from '../data/loanRecords';
import { findAll as findAllLoans, LoanType, type Loan } from '../data/loans';
import * as old from './legacyBridge';
import * as neu from './loanTransactions';
import type { NewLoanData, NewLoanRecordData } from './loanWrites';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const NOW = Instant.parse('2022-05-20T12:00:00Z');
const SET = plannedAndLoans(NOW);
const NO_LOAN_CATEGORY: DataSet = {
  ...SET,
  name: 'no loan category',
  categories: SET.categories.filter((it) => it.id !== 'loans'),
};

interface Run<T> {
  readonly value?: T;
  readonly error?: string;
  readonly tables: TableDump;
}

async function runOn<T>(set: DataSet, f: () => Promise<T>): Promise<Run<T>> {
  await seed(set);
  resetUuids();
  try {
    const value = await f();
    return { value, tables: await dumpTables() };
  } catch (e) {
    return { error: String(e), tables: await dumpTables() };
  }
}

async function same<T>(set: DataSet, name: string, before: () => Promise<T>, after: () => Promise<T>) {
  const a = await runOn(set, before);
  const b = await runOn(set, after);
  expect(b, name).toEqual(a);
  return b;
}

describe.each([SET, NO_LOAN_CATEGORY])('loan transactions (LoanTransactionsLogic) — $name', (set) => {
  let accounts: Account[] = [];
  let loans: Loan[] = [];
  let records: LoanRecord[] = [];
  const account = (id: string | null) => accounts.find((it) => it.id === id) ?? null;

  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    // built on an empty database: the old LoanTransactionsCore caches no base currency
    await initAppRuntime(IvyAndroidApp.appLayer());
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
    await seed(set);
    accounts = await findAllAccountRows();
    loans = [...(await findAllLoans()), ...set.loans!.filter((it) => it.isDeleted)];
    records = (await Promise.all(loans.map((it) => findAllByLoanId(it.id)))).flat();
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  it('createAssociatedLoanTransaction (main transaction of a new loan)', async () => {
    for (const createLoanTransaction of [true, false]) {
      for (const accountId of ['eur', 'usd', 'gbp', 'none', null]) {
        for (const type of [LoanType.BORROW, LoanType.LEND]) {
          const data: NewLoanData = {
            name: ' New loan ',
            amount: 123.45,
            type,
            color: 0,
            icon: null,
            account: account(accountId),
            note: null,
            createLoanTransaction,
            dateTime: LocalDateTime.of(2022, 5, 1, 10, 0),
          };
          await same(
            set,
            `${createLoanTransaction} ${accountId} ${type}`,
            () => old.createAssociatedLoanTransaction(data, 'newLoan'),
            () => neu.createAssociatedLoanTransaction(data, 'newLoan'),
          );
        }
      }
    }
  });

  it('editAssociatedLoanTransaction / deleteAssociatedLoanTransactions of every loan', async () => {
    for (const loan of loans) {
      const variants: Loan[] = [
        loan,
        { ...loan, name: 'Renamed', amount: 42, accountId: 'usd', type: LoanType.LEND },
        { ...loan, accountId: null },
      ];
      for (const edited of variants) {
        for (const create of [true, false]) {
          await same(
            set,
            `${loan.id} ${create}`,
            () => old.editAssociatedLoanTransaction(edited, create),
            () => neu.editAssociatedLoanTransaction(edited, create),
          );
        }
      }
      await same(
        set,
        `delete ${loan.id}`,
        () => old.deleteAssociatedLoanTransactions(loan.id),
        () => neu.deleteAssociatedLoanTransactions(loan.id),
      );
    }
  });

  it('recalculateLoanRecords when the loan account changes', async () => {
    const ids = ['eur', 'usd', 'gbp', 'none', 'jpy', 'blankCur', null];
    for (const loan of loans) {
      for (const from of ids) {
        for (const to of ids) {
          await same(
            set,
            `${loan.id} ${from} → ${to}`,
            () => old.recalculateLoanRecords(from, to, loan.id),
            () => neu.recalculateLoanRecords(from, to, loan.id),
          );
        }
      }
    }
  });

  it('converted amounts of new / edited records', async () => {
    const ids = ['eur', 'usd', 'gbp', 'none', 'jpy', null];
    for (const loanAccountId of ids) {
      for (const accountId of ids) {
        const data: NewLoanRecordData = {
          note: ' paid ',
          amount: 33.3,
          dateTime: NOW,
          interest: false,
          account: account(accountId),
          createLoanRecordTransaction: true,
          convertedAmount: null,
          loanRecordType: LoanRecordType.DECREASE,
        };
        await same(
          set,
          `new ${loanAccountId} ${accountId}`,
          () => old.convertedAmountForNewRecord(data, loanAccountId),
          () => neu.convertedAmountForNewRecord(data, loanAccountId),
        );
        for (const original of records) {
          for (const recalc of [false, true]) {
            for (const edited of [
              { ...original, accountId },
              { ...original, accountId, amount: original.amount * 1.37 + 0.01 },
            ]) {
              await same(
                set,
                `edit ${original.id} ${loanAccountId} ${accountId} ${recalc}`,
                () => old.convertedAmountForEditedRecord(loanAccountId, edited, original, recalc),
                () => neu.convertedAmountForEditedRecord(loanAccountId, edited, original, recalc),
              );
            }
          }
        }
      }
    }
  });

  it('record transactions: create / edit / delete', async () => {
    for (const loan of loans) {
      for (const create of [true, false]) {
        for (const loanRecordType of [LoanRecordType.DECREASE, LoanRecordType.INCREASE]) {
          for (const accountId of ['usd', 'eur', null]) {
            const data: NewLoanRecordData = {
              note: 'Paid back',
              amount: 12,
              dateTime: NOW.minusSeconds(3600),
              interest: false,
              account: account(accountId),
              createLoanRecordTransaction: create,
              convertedAmount: null,
              loanRecordType,
            };
            await same(
              set,
              `create ${loan.id} ${create} ${loanRecordType} ${accountId}`,
              () => old.createAssociatedLoanRecordTransaction(loan, 'newRecord', data),
              () => neu.createAssociatedLoanRecordTransaction(loan, 'newRecord', data),
            );
          }
        }
      }
    }
    for (const record of records) {
      const loan = loans.find((it) => it.id === record.loanId)!;
      for (const edited of [record, { ...record, note: null, amount: 1, accountId: 'gbp' }]) {
        for (const create of [true, false]) {
          await same(
            set,
            `edit ${record.id} ${create}`,
            () => old.editAssociatedLoanRecordTransaction(loan, edited, create),
            () => neu.editAssociatedLoanRecordTransaction(loan, edited, create),
          );
        }
      }
      await same(
        set,
        `delete ${record.id}`,
        () => old.deleteAssociatedLoanRecordTransaction(record.id),
        () => neu.deleteAssociatedLoanRecordTransaction(record.id),
      );
    }
  });

  it('updateAssociatedLoanData of every (edited) transaction, with the start / end callbacks', async () => {
    const rows = (await findAllTransactionRows()).filter((it) => Number.isFinite(it.amount));
    const edited = rows.flatMap((it) => [
      it,
      { ...it, amount: 999, title: 'Edited', accountId: 'gbp', type: TransactionType.INCOME },
      { ...it, loanId: 'l1', loanRecordId: null, title: '', dateTime: null },
      { ...it, loanId: 'l1', loanRecordId: 'rec3', accountId: 'usd' },
      { ...it, loanId: 'l2', loanRecordId: 'missing' },
    ]);
    for (const t of edited) {
      for (const accountsChanged of [true, false]) {
        const calls = (run: (s: () => void, e: () => void) => Promise<void>) => async () => {
          const log: string[] = [];
          await run(
            () => log.push('start'),
            () => log.push('end'),
          );
          return log;
        };
        await same(
          set,
          `${t.id} ${accountsChanged}`,
          calls((s, e) => oldEdit.updateAssociatedLoanData(t, s, e, accountsChanged)),
          calls((s, e) => neu.updateAssociatedLoanData(t, s, e, accountsChanged)),
        );
      }
    }
  });
});
