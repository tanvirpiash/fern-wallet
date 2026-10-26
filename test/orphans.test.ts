/**
 * Deleting things: an account with transactions / transfers / loans (moved to another account first) / planned
 * payments, a category used by budgets and transactions, "delete all data". Afterwards every screen loader must still
 * work on the orphaned rows.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb, queryAll } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { currentMonthPeriod, toRange, TimePeriod } from '@fern/core/time/period';
import { loadAccountsTab } from '@fern/features/accounts/logic/accountsTab';
import {
  deleteById as deleteAccountRow,
  findAll as findAllAccounts,
  saveMany as saveAccounts,
} from '@fern/features/accounts/data/accounts';
import { exportCsv } from '@fern/features/backup/logic/csvExport';
import { generateBackupJson } from '@fern/features/backup/logic/backup';
import { loadBalance } from '@fern/features/balance/logic/balance';
import { saveMany as saveBudgets } from '@fern/features/budgets/data/budgets';
import { loadBudgetsOverview } from '@fern/features/budgets/logic/loadBudgets';
import { loadCategoriesWithStats } from '@fern/features/categories/logic/loadCategories';
import { loadHome } from '@fern/features/home/logic/loadHome';
import { LoanRecordType, saveMany as saveLoanRecords } from '@fern/features/loans/data/loanRecords';
import { LoanType, saveMany as saveLoans } from '@fern/features/loans/data/loans';
import { loadLoanDetails } from '@fern/features/loans/logic/loanDetails';
import { loadLoans } from '@fern/features/loans/logic/loanList';
import { addLoanRecord, editLoan, editLoanRecord, removeLoan } from '@fern/features/loans/logic/loanWrites';
import { loadPieChart } from '@fern/features/piechart/logic/pieChart';
import { IntervalType, saveMany as savePlanned } from '@fern/features/planned/data/plannedPaymentRules';
import { loadPlannedPayments } from '@fern/features/planned/logic/plannedPayments';
import { buildReport } from '@fern/features/reports/logic/report';
import { emptyFilter } from '@fern/features/reports/logic/reportFilter';
import { searchTransactions } from '@fern/features/search/logic/searchTransactions';
import { logout } from '@fern/features/settings/logic/logout';
import { saveAssociations, saveMany as saveTags } from '@fern/features/tags/data/tags';
import { saveMany as saveTransactions, TransactionType } from '@fern/features/transactions/data/transactions';
import {
  loadTransactionsScreen,
  type TransactionsTarget,
} from '@fern/features/transactions/logic/loadTransactionsScreen';
import { deleteAccount, deleteCategory } from '@fern/features/transactions/logic/transactionsActions';
import { closeInMemoryDatabase } from './db/inMemoryDb';
import { account, CAR, FOOD, seedWallet, transaction, USD_ACCOUNT } from './featureFixtures';

const GONE = '0a000000-0000-0000-0000-0000000000ff';
const LOAN = '09000000-0000-0000-0000-000000000001';
const TAG = '07000000-0000-0000-0000-000000000001';
const target = (overrides: Partial<TransactionsTarget>): TransactionsTarget => ({
  accountId: null,
  categoryId: null,
  unspecifiedCategory: null,
  accountIdFilterList: [],
  transactions: [],
  ...overrides,
});

async function seedOrphanMakers(): Promise<void> {
  await saveAccounts([{ ...account(GONE, 'USD', 5), name: 'Gone' }]);
  const now = Instant.now();
  const trns = [
    transaction(TransactionType.TRANSFER, USD_ACCOUNT, 40, null, { toAccountId: GONE, toAmount: 40, title: 'to gone' }),
    transaction(TransactionType.TRANSFER, GONE, 15, null, { toAccountId: USD_ACCOUNT, toAmount: 15 }),
    transaction(TransactionType.EXPENSE, GONE, 3, CAR),
    transaction(TransactionType.EXPENSE, USD_ACCOUNT, 4, CAR, { title: 'car only' }),
    transaction(TransactionType.EXPENSE, GONE, 9, FOOD, { dateTime: null, dueDate: now.plusSeconds(86_400) }),
  ];
  await saveTransactions(trns);
  await saveBudgets([
    {
      name: 'Car budget',
      amount: 100,
      categoryIdsSerialized: `${CAR},${FOOD}`,
      accountIdsSerialized: `${GONE},${USD_ACCOUNT}`,
      isSynced: false,
      isDeleted: false,
      orderId: 0,
      id: '0b000000-0000-0000-0000-000000000001',
    },
  ]);
  await savePlanned([
    {
      startDate: now.plusSeconds(86_400),
      intervalN: 1,
      intervalType: IntervalType.MONTH,
      oneTime: false,
      type: TransactionType.EXPENSE,
      accountId: USD_ACCOUNT,
      amount: 20,
      categoryId: CAR,
      title: 'Insurance',
      description: null,
      isSynced: false,
      isDeleted: false,
      id: '0d000000-0000-0000-0000-000000000001',
    },
  ]);
  await saveLoans([
    {
      name: 'Loan via gone',
      amount: 500,
      type: LoanType.BORROW,
      color: 0,
      icon: null,
      orderNum: 0,
      accountId: GONE,
      note: null,
      isSynced: false,
      isDeleted: false,
      dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
      id: LOAN,
    },
  ]);
  await saveLoanRecords([
    {
      loanId: LOAN,
      amount: 50,
      note: null,
      dateTime: now,
      interest: false,
      accountId: GONE,
      convertedAmount: null,
      loanRecordType: LoanRecordType.DECREASE,
      isSynced: false,
      isDeleted: false,
      id: '08000000-0000-0000-0000-000000000001',
    },
  ]);
  await saveTags([
    {
      id: TAG,
      name: 'tag',
      description: null,
      color: 0,
      icon: null,
      orderNum: 0,
      dateTime: now,
      isDeleted: false,
      lastSyncedTime: now,
    },
  ]);
  await saveAssociations([{ tagId: TAG, associatedId: trns[2]!.id, lastSyncedTime: now, isDeleted: false }]);
}

async function loadEveryScreen(): Promise<void> {
  const period = currentMonthPeriod(1);
  const range = toRange(period, 1);
  const accounts = await findAllAccounts();
  await loadHome(period, 1);
  await loadAccountsTab(1);
  await loadBudgetsOverview();
  await loadBalance(period, 1);
  await loadCategoriesWithStats();
  await loadLoans();
  await loadLoanDetails(LOAN);
  await loadLoanDetails('09000000-0000-0000-0000-0000000000ff');
  await loadPlannedPayments();
  await loadTransactionsScreen(target({ accountId: USD_ACCOUNT }), period, 1);
  await loadTransactionsScreen(target({ categoryId: null, unspecifiedCategory: true }), period, 1);
  for (const type of [TransactionType.EXPENSE, TransactionType.INCOME]) {
    await loadPieChart({
      baseCurrency: 'USD',
      range,
      type,
      accountIdFilterList: [GONE, USD_ACCOUNT],
      treatTransferAsIncExp: true,
      showAccountTransfersCategory: true,
      existingTransactions: [],
    });
  }
  const filter = {
    ...emptyFilter('USD'),
    trnTypes: [TransactionType.EXPENSE, TransactionType.INCOME, TransactionType.TRANSFER],
    period: TimePeriod({ fromToRange: range }),
    accounts,
  };
  await buildReport({ filter, baseCurrency: 'USD', accounts, unspecifiedCategoryId: 'unspecified', range });
  await searchTransactions('', 'USD');
  await exportCsv();
  await generateBackupJson();
}

describe('deleting accounts / categories / everything', () => {
  beforeEach(async () => {
    await seedWallet();
    await seedOrphanMakers();
  });
  afterEach(() => closeInMemoryDatabase());

  it('before deleting, every screen loads', async () => {
    await loadEveryScreen();
  });

  it('deleting an account removes its transactions and planned rules; screens still load', async () => {
    await deleteAccount(GONE, USD_ACCOUNT);
    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: GONE })).toEqual([]);
    expect(await queryAll('SELECT id FROM transactions WHERE accountId = :id', { id: GONE })).toEqual([]);
    await loadEveryScreen();
    // the account screen that deleted it refetches once more before it closes: a query error (the screen keeps its
    // last data and goes back; queries never throw into rendering)
    await expect(loadTransactionsScreen(target({ accountId: GONE }), currentMonthPeriod(1), 1)).rejects.toThrow(
      'account not found',
    );
  });

  it('deleting an account is atomic: a failing step deletes nothing', async () => {
    const before = await queryAll('SELECT id FROM transactions ORDER BY id');
    getDb().execSync("CREATE TRIGGER fail BEFORE DELETE ON accounts BEGIN SELECT RAISE(ABORT, 'disk I/O error'); END");
    await expect(deleteAccount(GONE, USD_ACCOUNT)).rejects.toThrow('disk I/O error');
    expect(await queryAll('SELECT id FROM transactions ORDER BY id')).toEqual(before);
    expect(await queryAll('SELECT isDeleted FROM planned_payment_rules')).toEqual([{ isDeleted: 0 }]);
  });

  it('deleting a category used by budgets / transactions / planned payments; screens still load', async () => {
    await deleteCategory(CAR);
    await loadEveryScreen();
    await expect(loadTransactionsScreen(target({ categoryId: CAR }), currentMonthPeriod(1), 1)).rejects.toThrow(
      'category not found',
    );
    // its transactions stay (now without a category)
    const titles = await queryAll<{ title: string | null }>('SELECT title FROM transactions WHERE categoryId = :id', {
      id: CAR,
    });
    expect(titles.map((it) => it.title)).toContain('car only');
  });

  it('deleting both, then every screen', async () => {
    await deleteAccount(GONE, USD_ACCOUNT);
    await deleteCategory(CAR);
    await deleteCategory(FOOD);
    await loadEveryScreen();
  });

  it('"delete all data" leaves every table and setting empty', async () => {
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    await logout();
    const tables = getDb()
      .getAllSync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'room_master_table'",
      )
      .map((it) => it.name);
    for (const table of tables) expect([table, getDb().getAllSync(`SELECT * FROM ${table}`)]).toEqual([table, []]);
    expect(Array.from(prefs.entries())).toEqual([]);
  });
});

describe('balances after deleting an account with transfers', () => {
  beforeEach(async () => {
    await seedWallet();
    await seedOrphanMakers();
  });
  afterEach(() => closeInMemoryDatabase());

  it("transfers with the deleted account become the other account's expense / income: its balance stays", async () => {
    // user decision 2026-10-25 (Kotlin dropped the −40 to the deleted account and deleted the +15 from it, so the
    // other account's balance jumped by +25)
    const { accountBalance } = await import('@fern/features/accounts/logic/balance');
    const before = (await accountBalance(USD_ACCOUNT)).toNumber();
    await deleteAccount(GONE, USD_ACCOUNT);
    expect((await accountBalance(USD_ACCOUNT)).toNumber()).toBe(before);
    expect(
      await queryAll(
        'SELECT type, accountId, amount, toAccountId, toAmount, title FROM transactions WHERE amount IN (40, 15) ORDER BY amount',
      ),
    ).toEqual([
      // untitled: says where the money came from
      {
        type: 'INCOME',
        accountId: USD_ACCOUNT,
        amount: 15,
        toAccountId: null,
        toAmount: null,
        title: 'Transfer from Gone',
      },
      { type: 'EXPENSE', accountId: USD_ACCOUNT, amount: 40, toAccountId: null, toAmount: null, title: 'to gone' },
    ]);
    const screen = await loadTransactionsScreen(target({ accountId: USD_ACCOUNT }), currentMonthPeriod(1), 1);
    expect(JSON.stringify(screen)).toContain('to gone');
    // the deleted account's own rows (its expenses, a transfer to itself) went with it
    expect(
      await queryAll('SELECT id FROM transactions WHERE accountId = :id OR toAccountId = :id', { id: GONE }),
    ).toEqual([]);
  });

  it('a loan and its records left on a deleted account still show (no account) and every loan action works', async () => {
    // Fern moves the loans before deleting an account; data from the Kotlin app (a backup) can still have such loans
    await deleteAccountRow(GONE);
    const details = await loadLoanDetails(LOAN);
    expect(details.loan?.accountId).toBe(GONE);
    expect(details.selectedLoanAccount).toBeNull();
    expect(details.displayLoanRecords.map((it) => [it.account, it.loanRecordCurrencyCode])).toEqual([[null, 'USD']]);
    expect(details.amountPaid).toBe(50);
    expect((await loadLoans()).pendingLoans.map((it) => it.loan.id)).toContain(LOAN);

    const loan = details.loan!;
    const record = details.displayLoanRecords[0]!.loanRecord;
    await addLoanRecord(loan, {
      note: 'more',
      amount: 5,
      dateTime: Instant.now(),
      interest: false,
      account: null,
      createLoanRecordTransaction: false,
      convertedAmount: null,
      loanRecordType: LoanRecordType.DECREASE,
    });
    await editLoanRecord(loan, {
      newLoanRecord: { ...record, amount: 60 },
      originalLoanRecord: record,
      createLoanRecordTransaction: false,
      reCalculateLoanAmount: false,
    });
    expect((await loadLoanDetails(LOAN)).amountPaid).toBe(65);
    // moved onto an existing account: its main transaction is created there
    await editLoan(loan, { ...loan, accountId: USD_ACCOUNT }, true);
    expect((await loadLoanDetails(LOAN)).selectedLoanAccount?.id).toBe(USD_ACCOUNT);
    expect(await queryAll('SELECT accountId FROM transactions WHERE loanId = :id', { id: LOAN })).toEqual([
      { accountId: USD_ACCOUNT },
    ]);
    expect(await removeLoan((await loadLoanDetails(LOAN)).loan!)).toBe(true);
    expect(await queryAll('SELECT id FROM loan_records')).toEqual([]);
  });

  it("multi-currency transfers keep the amount on the other account's side", async () => {
    const { accountBalance } = await import('@fern/features/accounts/logic/balance');
    const JPY_GONE = '0a000000-0000-0000-0000-0000000000fe';
    await saveAccounts([{ ...account(JPY_GONE, 'JPY', 6), name: 'Yen' }]);
    await saveTransactions([
      // 10 USD left the USD account, 1500 JPY arrived on the deleted one
      transaction(TransactionType.TRANSFER, USD_ACCOUNT, 10, null, { toAccountId: JPY_GONE, toAmount: 1500 }),
      // 3000 JPY left the deleted account, 20 USD arrived on the USD account
      transaction(TransactionType.TRANSFER, JPY_GONE, 3000, null, { toAccountId: USD_ACCOUNT, toAmount: 20 }),
      // within the deleted account
      transaction(TransactionType.TRANSFER, JPY_GONE, 7, null, { toAccountId: JPY_GONE, toAmount: 7 }),
    ]);
    const before = (await accountBalance(USD_ACCOUNT)).toNumber();
    await deleteAccount(JPY_GONE);
    expect((await accountBalance(USD_ACCOUNT)).toNumber()).toBe(before);
    expect(
      await queryAll(
        'SELECT type, accountId, amount, toAccountId, toAmount, title FROM transactions WHERE accountId = :usd AND amount IN (10, 20) ORDER BY amount',
        { usd: USD_ACCOUNT },
      ),
    ).toEqual([
      {
        type: 'EXPENSE',
        accountId: USD_ACCOUNT,
        amount: 10,
        toAccountId: null,
        toAmount: null,
        title: 'Transfer to Yen',
      },
      {
        type: 'INCOME',
        accountId: USD_ACCOUNT,
        amount: 20,
        toAccountId: null,
        toAmount: null,
        title: 'Transfer from Yen',
      },
    ]);
    const left = 'SELECT id FROM transactions WHERE accountId = :id OR toAccountId = :id';
    expect(await queryAll(left, { id: JPY_GONE })).toEqual([]);
  });
});
