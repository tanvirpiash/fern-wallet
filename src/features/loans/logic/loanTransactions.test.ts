/**
 * Characterization of the loan ↔ transaction sync (Kotlin `LoanTransactionsLogic`: `LTLoanMapper`,
 * `LTLoanRecordMapper`, `LoanTransactionsCore`): the rows each call adds / removes (pinned "now", sequential ids),
 * the converted record amounts and the start / end callbacks — with and without a category whose name contains
 * "loan".
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file ran the old units (real app runtime, through the
 * old bridges) and the new functions on identical copies of both data sets and compared returned values, callbacks
 * and every table row exactly — all equal; the snapshots were recorded from the unchanged new functions right after.
 *
 * Snapshot change 2026-10-25 (user decisions "missing exchange rate" + "currency decimals"): a record whose currency
 * has no exchange rate keeps `convertedAmount` null (Kotlin stored the amount 1:1; the loan's numbers now convert it
 * when read, or leave it out), and a converted amount is rounded HALF_EVEN to the loan currency's decimals
 * (3.3000000000000003 → 3.3; a JPY loan has none: 10.56 → 11).
 *
 * Snapshot change 2026-10-25 (coordinator: stale converted amounts): when the loan's currency changes (editing its
 * account, its main transaction's account, or moving the loans of a deleted account), every record in another
 * currency is converted afresh into the new loan currency (`calculateLoanRecords`). Kotlin kept the old converted
 * amount of a record whose own currency didn't change — a figure in the old loan currency, read in the new one. In
 * these data sets that shows only where the loan moves onto the blank-currency account ("… → blankCur" in
 * `recalculateLoanRecords`) or its main transaction onto the ' gbp ' account (`updateAssociatedLoanData`, "lt1 /
 * lt4 variant 1 true"): rec1 (50 USD, converted 45.45) and rec6 (7 EUR, converted 7.7) now store null (no rate to
 * those stored codes: converted when read, or left out) instead of keeping the old figure; every other case is
 * unchanged (rows added to the snapshots, none removed).
 */
import { Instant, LocalDateTime, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, tableChanges } from '../../../../test/tableDump';
import { resetClock, setClock } from '@fern/core/time/clock';
import { findAll as findAllAccountRows, type Account } from '@fern/features/accounts/data/accounts';
import { findAll as findAllTransactionRows, TransactionType } from '@fern/features/transactions/data/transactions';
import { findAllByLoanId, LoanRecordType, type LoanRecord } from '../data/loanRecords';
import { findAll as findAllLoans, LoanType, type Loan } from '../data/loans';
import * as sync from './loanTransactions';
import type { NewLoanData, NewLoanRecordData } from './loanWrites';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const NOW = Instant.parse('2022-05-20T12:00:00Z');
const SET = plannedAndLoans(NOW);
const NO_LOAN_CATEGORY: DataSet = {
  ...SET,
  name: 'no loan category',
  categories: SET.categories.filter((it) => it.id !== 'loans'),
};

describe.each([SET, NO_LOAN_CATEGORY])('loan transactions (Kotlin LoanTransactionsLogic) — $name', (set) => {
  let accounts: Account[] = [];
  let loans: Loan[] = [];
  let records: LoanRecord[] = [];
  const account = (id: string | null) => accounts.find((it) => it.id === id) ?? null;

  /** The rows `f` adds / removes on a fresh copy of the data set (with what it returned, if anything). */
  async function changes<T>(f: () => Promise<T>) {
    await seed(set);
    const before = await dumpTables();
    resetUuids();
    const value = await f();
    const result = { changes: tableChanges(before, await dumpTables()) };
    return value === undefined ? result : { value, ...result };
  }

  /** Runs every case; the snapshot lists the cases that changed something (the others must return nothing). */
  async function record(cases: Record<string, () => Promise<unknown>>) {
    const out: Record<string, unknown> = {};
    for (const [name, f] of Object.entries(cases)) {
      const result = await changes(f);
      if (Object.keys(result.changes).length > 0 || 'value' in result) out[name] = result;
    }
    return out;
  }

  beforeAll(async () => {
    await openInMemoryDatabase();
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
    const cases: Record<string, () => Promise<unknown>> = {};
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
          cases[`${createLoanTransaction} ${accountId} ${type}`] = () =>
            sync.createAssociatedLoanTransaction(data, 'newLoan');
        }
      }
    }
    expect(await record(cases)).toMatchSnapshot();
  });

  it("the loan's own transaction is dated at the loan's date (app zone), on create and when the date is edited", async () => {
    await seed(set);
    const data: NewLoanData = {
      name: 'Dated',
      amount: 10,
      type: LoanType.BORROW,
      color: 0,
      icon: null,
      account: account('usd'),
      note: null,
      createLoanTransaction: true,
      dateTime: LocalDateTime.of(2022, 3, 1, 9, 30),
    };
    await sync.createAssociatedLoanTransaction(data, 'datedLoan');
    const main = async () =>
      (await findAllTransactionRows()).find((it) => it.loanId === 'datedLoan' && it.loanRecordId == null);
    // 09:30 at UTC+3
    expect((await main())?.dateTime?.toString()).toBe('2022-03-01T06:30:00Z');

    const edited: Loan = {
      name: 'Dated',
      amount: 10,
      type: LoanType.BORROW,
      color: 0,
      icon: null,
      orderNum: 0,
      accountId: 'usd',
      note: null,
      isSynced: false,
      isDeleted: false,
      dateTime: LocalDateTime.of(2022, 4, 2, 18, 0),
      id: 'datedLoan',
    };
    await sync.editAssociatedLoanTransaction(edited, true);
    expect((await main())?.dateTime?.toString()).toBe('2022-04-02T15:00:00Z');
  });

  it('editAssociatedLoanTransaction / deleteAssociatedLoanTransactions of every loan', async () => {
    const cases: Record<string, () => Promise<unknown>> = {};
    for (const loan of loans) {
      const variants: Loan[] = [
        loan,
        { ...loan, name: 'Renamed', amount: 42, accountId: 'usd', type: LoanType.LEND },
        { ...loan, accountId: null },
      ];
      for (const [index, edited] of variants.entries()) {
        for (const create of [true, false]) {
          cases[`${loan.id} variant ${index} ${create}`] = () => sync.editAssociatedLoanTransaction(edited, create);
        }
      }
      cases[`delete ${loan.id}`] = () => sync.deleteAssociatedLoanTransactions(loan.id);
    }
    expect(await record(cases)).toMatchSnapshot();
  });

  it('recalculateLoanRecords when the loan account changes', async () => {
    const ids = ['eur', 'usd', 'none', 'blankCur', null];
    const cases: Record<string, () => Promise<unknown>> = {};
    for (const loan of loans) {
      for (const from of ids) {
        for (const to of ids) {
          cases[`${loan.id} ${from} → ${to}`] = () => sync.recalculateLoanRecords(from, to, loan.id);
        }
      }
    }
    expect(await record(cases)).toMatchSnapshot();
  });

  it('converted amounts of new / edited records', async () => {
    await seed(set);
    const ids = ['eur', 'usd', 'gbp', 'none', 'jpy', null];
    const lines: string[] = [];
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
        lines.push(`new ${loanAccountId} ${accountId}: ${await sync.convertedAmountForNewRecord(data, loanAccountId)}`);
        for (const original of records) {
          const values: (number | null)[] = [];
          for (const recalc of [false, true]) {
            for (const edited of [
              { ...original, accountId },
              { ...original, accountId, amount: original.amount * 1.37 + 0.01 },
            ]) {
              values.push(await sync.convertedAmountForEditedRecord(loanAccountId, edited, original, recalc));
            }
          }
          lines.push(`edit ${original.id} ${loanAccountId} ${accountId}: ${values.map(String).join(' ')}`);
        }
      }
    }
    expect(lines).toMatchSnapshot();
  });

  it('record transactions: create / edit / delete', async () => {
    const cases: Record<string, () => Promise<unknown>> = {};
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
            cases[`create ${loan.id} ${create} ${loanRecordType} ${accountId}`] = () =>
              sync.createAssociatedLoanRecordTransaction(loan, 'newRecord', data);
          }
        }
      }
    }
    for (const record of records) {
      const loan = loans.find((it) => it.id === record.loanId)!;
      for (const [index, edited] of [record, { ...record, note: null, amount: 1, accountId: 'gbp' }].entries()) {
        for (const create of [true, false]) {
          cases[`edit ${record.id} variant ${index} ${create}`] = () =>
            sync.editAssociatedLoanRecordTransaction(loan, edited, create);
        }
      }
      cases[`delete ${record.id}`] = () => sync.deleteAssociatedLoanRecordTransaction(record.id);
    }
    expect(await record(cases)).toMatchSnapshot();
  });

  it('updateAssociatedLoanData of every (edited) transaction, with the start / end callbacks', async () => {
    await seed(set);
    // the loan transactions and one settled / one planned other transaction (the equivalence run covered every row)
    const rows = (await findAllTransactionRows()).filter((it) =>
      ['lt1', 'lt2', 'lt3', 'lt4', 's1', 'd1'].includes(it.id),
    );
    const cases: Record<string, () => Promise<unknown>> = {};
    for (const it of rows) {
      const variants = [
        it,
        { ...it, amount: 999, title: 'Edited', accountId: 'gbp', type: TransactionType.INCOME },
        { ...it, loanId: 'l1', loanRecordId: null, title: '', dateTime: null },
        { ...it, loanId: 'l1', loanRecordId: 'rec3', accountId: 'usd' },
        { ...it, loanId: 'l2', loanRecordId: 'missing' },
      ];
      for (const [index, t] of variants.entries()) {
        for (const accountsChanged of [true, false]) {
          cases[`${it.id} variant ${index} ${accountsChanged}`] = async () => {
            const log: string[] = [];
            await sync.updateAssociatedLoanData(
              t,
              () => log.push('start'),
              () => log.push('end'),
              accountsChanged,
            );
            return log.length > 0 ? log.join(',') : undefined;
          };
        }
      }
    }
    expect(await record(cases)).toMatchSnapshot();
  });
});
