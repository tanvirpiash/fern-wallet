/**
 * Keeps loans, loan records and their transactions in sync (Kotlin `LoanTransactionsLogic` = `LTLoanMapper` +
 * `LTLoanRecordMapper` over `LoanTransactionsCore`):
 * - a loan's "main" transaction (borrowed = income, lent = expense) and a record's transaction (a decrease reverses
 *   it) are created / updated / deleted with the loan or record;
 * - editing such a transaction updates its loan or record;
 * - a record in another currency than its loan's account keeps its amount converted to the loan's currency
 *   (`convertedAmount`), recalculated when the loan's account changes.
 * Transactions without a category get the first category whose name contains "loan" (a "Loans" category is created
 * when there is none).
 *
 * Kotlin quirks kept: the account currencies are the stored `currency` column (an account without one, or no account,
 * counts as the base currency); the conversion uses the deprecated exchange helper (`convertAmount`).
 * NOTE(port): Kotlin cached the base currency once per process (read in the background when the singleton was
 * built); it's read when needed here — the same unless the base currency changes while the app runs.
 *
 * The functions a loan / record flow runs inside its database transaction take its handle (`db`, last).
 */
import * as Crypto from 'expo-crypto';
import type { Instant } from '@js-joda/core';
import { appDb, type Db, transaction } from '@fern/core/db/database';
import { decimalPlaces } from '@fern/core/money/currency';
import { Money } from '@fern/core/money/decimal';
import { nowInstant, toUTC } from '@fern/core/time/clock';
import { findAll as findAllAccountRows, type Account } from '@fern/features/accounts/data/accounts';
import { findAllCategories, saveCategory } from '@fern/features/categories/logic/categories';
import { convertAmount } from '@fern/features/exchange-rates/logic/exchangeRates';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import * as transactions from '@fern/features/transactions/data/transactions';
import {
  findLoanTransaction,
  TransactionType,
  writeTransaction,
  type Transaction,
} from '@fern/features/transactions/logic/transactionRules';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import * as loans from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import type { NewLoanData, NewLoanRecordData } from './loanWrites';

/** The color of the "Loans" category created on demand (Kotlin `IVY_COLOR_PICKER_COLORS_FREE[4]`, `Blue2`). */
const LOANS_CATEGORY_COLOR = 0xff45e6e6 | 0;

// ---------------------------------------------------------------- core (Kotlin LoanTransactionsCore)

/** Kotlin `baseCurrency()`: the settings row's currency (throws without a settings row). */
async function baseCurrency(db: Db = appDb): Promise<string> {
  return (await findSettings(db)).currency;
}

/** Kotlin `fetchAccounts()`: the (not deleted) accounts as stored. */
function fetchAccounts(db: Db = appDb): Promise<Account[]> {
  return findAllAccountRows(false, db);
}

/** Kotlin `UUID?.fetchAssociatedCurrencyCode(accounts)`: the account's stored currency, else the base currency. */
async function currencyOf(accountId: string | null, accounts: readonly Account[], db: Db = appDb): Promise<string> {
  const account = accountId != null ? (accounts.find((acc) => acc.id === accountId) ?? null) : null;
  return account?.currency ?? (await baseCurrency(db));
}

/** A converted amount rounded HALF_EVEN to the currency's decimals (JPY 0, EUR 2, KWD 3; Kotlin stored it as is). */
const roundedTo = (amount: number, currency: string): number =>
  Number.isFinite(amount) ? Money.of(amount).setScale(decimalPlaces(currency)).toNumber() : amount;

/**
 * Kotlin `computeConvertedAmount`: a record's amount in the loan account's currency — null when the record's currency
 * is the loan's, a fresh conversion when asked to / the record's currency changed / there was none, else the old
 * converted amount scaled to the new amount; rounded to the loan currency's decimals. Without an exchange rate it's
 * null too (no conversion stored; the loan's numbers convert the record when they're read, or leave it out).
 */
async function computeConvertedAmount(
  oldLoanRecordAccountId: string | null,
  oldLoanRecordConvertedAmount: number | null,
  oldLoanRecordAmount: number,
  newLoanRecordAccountId: string | null,
  newLoanRecordAmount: number,
  loanAccountId: string | null,
  accounts: readonly Account[],
  reCalculateLoanAmount: boolean = false,
  db: Db = appDb,
): Promise<number | null> {
  const newLoanRecordCurrency = await currencyOf(newLoanRecordAccountId, accounts, db);
  const oldLoanRecordCurrency = await currencyOf(oldLoanRecordAccountId, accounts, db);
  const loanCurrency = await currencyOf(loanAccountId, accounts, db);

  const loanRecordCurrenciesChanged = oldLoanRecordCurrency !== newLoanRecordCurrency;

  if (newLoanRecordCurrency === loanCurrency) return null;
  if (reCalculateLoanAmount || loanRecordCurrenciesChanged || oldLoanRecordConvertedAmount == null) {
    const converted = await convertAmount(
      await baseCurrency(db),
      newLoanRecordAmount,
      newLoanRecordCurrency,
      loanCurrency,
      undefined,
      db,
    );
    return converted != null ? roundedTo(converted, loanCurrency) : null;
  }
  if (oldLoanRecordAmount !== newLoanRecordAmount) {
    return roundedTo(newLoanRecordAmount * (oldLoanRecordConvertedAmount / oldLoanRecordAmount), loanCurrency);
  }
  return oldLoanRecordConvertedAmount;
}

/** Kotlin `getCategoryId(existingCategoryId)` */
async function getCategoryId(existingCategoryId: string | null, db: Db): Promise<string | null> {
  if (existingCategoryId != null) return existingCategoryId;

  const categoryList = await findAllCategories(db);
  const loanCategory = categoryList.find((category) => category.name.toLowerCase().includes('loan')) ?? null;
  if (loanCategory != null) return loanCategory.id;

  const created = {
    name: 'Loans',
    color: LOANS_CATEGORY_COLOR,
    icon: 'loan',
    orderNum: 0.0,
    isSynced: true,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
  await saveCategory(created, db);
  return created.id;
}

/** What `updateAssociatedTransaction` creates, updates or deletes. */
interface AssociatedTransaction {
  readonly createTransaction: boolean;
  readonly loanRecordId: string | null;
  readonly loanId: string;
  readonly amount: number;
  readonly loanType: LoanType;
  readonly selectedAccountId: string | null;
  readonly title: string | null;
  readonly time: Instant | null;
  readonly isLoanRecord: boolean;
  /** the existing associated transaction */
  readonly transaction: Transaction | null;
  readonly loanRecordType: LoanRecordType;
}

/**
 * Kotlin `updateAssociatedTransaction`: creates / updates the associated transaction when `createTransaction` (title,
 * category and time default to the existing transaction's, the time to now), else deletes the existing one.
 */
async function updateAssociatedTransaction(p: AssociatedTransaction, db: Db): Promise<void> {
  if (p.isLoanRecord && p.loanRecordId == null) return;

  if (p.createTransaction && p.transaction != null) {
    await createMainTransaction(
      p,
      p.title ?? p.transaction.title,
      p.transaction.categoryId,
      p.time ?? p.transaction.dateTime ?? nowInstant(),
      db,
    );
  } else if (p.createTransaction) {
    await createMainTransaction(p, p.title, null, p.time ?? nowInstant(), db);
  } else {
    await deleteTransaction(p.transaction, db);
  }
}

/** Kotlin `createMainTransaction` */
async function createMainTransaction(
  p: AssociatedTransaction,
  title: string | null,
  categoryId: string | null,
  time: Instant,
  db: Db,
): Promise<void> {
  const selectedAccountId = p.selectedAccountId;
  if (selectedAccountId == null) return;

  const transType =
    p.isLoanRecord && p.loanRecordType !== LoanRecordType.INCREASE
      ? p.loanType === LoanType.BORROW
        ? TransactionType.EXPENSE
        : TransactionType.INCOME
      : p.loanType === LoanType.BORROW
        ? TransactionType.INCOME
        : TransactionType.EXPENSE;

  const transCategoryId = await getCategoryId(categoryId, db);

  const loanRecordId = p.isLoanRecord ? p.loanRecordId : null;
  const modifiedTransaction: Transaction =
    p.transaction != null
      ? {
          ...p.transaction,
          loanId: p.loanId,
          loanRecordId,
          amount: p.amount,
          type: transType,
          accountId: selectedAccountId,
          title,
          categoryId: transCategoryId,
          dateTime: time,
        }
      : {
          accountId: selectedAccountId,
          type: transType,
          amount: p.amount,
          toAccountId: null,
          toAmount: p.amount,
          title,
          description: null,
          dateTime: time,
          categoryId: transCategoryId,
          dueDate: null,
          recurringRuleId: null,
          paidForDateTime: null,
          attachmentUrl: null,
          loanId: p.loanId,
          loanRecordId,
          isSynced: false,
          isDeleted: false,
          id: Crypto.randomUUID(),
        };

  await writeTransaction(modifiedTransaction, db);
}

async function deleteTransaction(t: Transaction | null, db: Db): Promise<void> {
  if (t != null) await transactions.deleteById(t.id, db);
}

/** Kotlin `deleteAssociatedTransactions(loanId, loanRecordId)` */
async function deleteAssociatedTransactions(loanId: string | null, loanRecordId: string | null, db: Db): Promise<void> {
  if (loanId == null && loanRecordId == null) return;

  const list: readonly (Transaction | null)[] =
    loanId != null
      ? await transactions.findAllByLoanId(loanId, db)
      : [await transactions.findLoanRecordTransaction(loanRecordId!, db)];

  await db.transaction(async (tx) => {
    for (const trans of list) await deleteTransaction(trans, tx);
  });
}

/**
 * Kotlin `LTLoanMapper.calculateLoanRecords`: the loan's records with their amounts converted for `newAccountId`.
 * When the loan's currency changes (`oldAccountId` → `newAccountId`), every record in another currency is converted
 * afresh into the new one (Kotlin kept the old converted amount of a record whose own currency didn't change — a
 * figure in the old loan currency, now read in the new one).
 */
async function calculateLoanRecords(
  oldAccountId: string | null,
  newAccountId: string | null,
  loanId: string,
  db: Db,
): Promise<LoanRecord[]> {
  const accounts = await fetchAccounts(db);
  const loanCurrencyChanged =
    (await currencyOf(oldAccountId, accounts, db)) !== (await currencyOf(newAccountId, accounts, db));
  const result: LoanRecord[] = [];
  for (const loanRecord of await loanRecords.findAllByLoanId(loanId, db)) {
    const convertedAmount = await computeConvertedAmount(
      loanRecord.accountId,
      loanRecord.convertedAmount,
      loanRecord.amount,
      loanRecord.accountId,
      loanRecord.amount,
      newAccountId,
      accounts,
      loanCurrencyChanged,
      db,
    );
    result.push({ ...loanRecord, convertedAmount });
  }
  return result;
}

// ---------------------------------------------------------------- loans (Kotlin LTLoanMapper)

/** The loan's own ("main") transaction, if "create main transaction" is on. */
export async function createAssociatedLoanTransaction(
  data: NewLoanData,
  loanId: string,
  db: Db = appDb,
): Promise<void> {
  await updateAssociatedTransaction(
    {
      createTransaction: data.createLoanTransaction,
      loanRecordId: null,
      loanId,
      amount: data.amount,
      loanType: data.type,
      selectedAccountId: data.account?.id ?? null,
      title: data.name,
      // the picked loan date, a wall clock in the app zone (NOTE: Kotlin dated it now)
      time: data.dateTime != null ? toUTC(data.dateTime) : null,
      isLoanRecord: false,
      transaction: null,
      loanRecordType: LoanRecordType.DECREASE,
    },
    db,
  );
}

/** Creates, updates or deletes the loan's main transaction (`createLoanTransaction`) after an edit. */
export async function editAssociatedLoanTransaction(
  loan: Loan,
  createLoanTransaction: boolean,
  db: Db = appDb,
): Promise<void> {
  const associated = await findLoanTransaction(loan.id, db);
  await updateAssociatedTransaction(
    {
      createTransaction: createLoanTransaction,
      loanRecordId: null,
      loanId: loan.id,
      amount: loan.amount,
      loanType: loan.type,
      selectedAccountId: loan.accountId,
      title: loan.name,
      // the loan's date (NOTE: Kotlin kept the transaction's time, or now)
      time: loan.dateTime != null ? toUTC(loan.dateTime) : (associated?.dateTime ?? null),
      isLoanRecord: false,
      transaction: associated,
      loanRecordType: LoanRecordType.DECREASE,
    },
    db,
  );
}

export function deleteAssociatedLoanTransactions(loanId: string, db: Db = appDb): Promise<void> {
  return deleteAssociatedTransactions(loanId, null, db);
}

/** Re-converts the records' amounts when the loan moves to an account in another currency. */
export async function recalculateLoanRecords(
  oldLoanAccountId: string | null,
  newLoanAccountId: string | null,
  loanId: string,
  db: Db = appDb,
): Promise<void> {
  const accounts = await fetchAccounts(db);
  if (
    oldLoanAccountId === newLoanAccountId ||
    (await currencyOf(oldLoanAccountId, accounts, db)) === (await currencyOf(newLoanAccountId, accounts, db))
  ) {
    return;
  }
  await loanRecords.saveMany(await calculateLoanRecords(oldLoanAccountId, newLoanAccountId, loanId, db), db);
}

/**
 * Kotlin `updateAssociatedLoan`: an edited loan transaction updates its loan (amount, name = the title if set, type
 * from income / expense, account) and, when the accounts changed, the records' converted amounts.
 */
async function updateAssociatedLoan(
  t: Transaction,
  onBackgroundProcessingStart: () => void,
  onBackgroundProcessingEnd: () => void,
  accountsChanged: boolean,
): Promise<void> {
  const loanId = t.loanId;
  if (loanId != null) {
    onBackgroundProcessingStart();
    const loan = await loans.findById(loanId);
    if (loan != null) {
      const newLoanRecords = accountsChanged
        ? await calculateLoanRecords(loan.accountId, t.accountId, loanId, appDb)
        : null;
      const modifiedLoan: Loan = {
        ...loan,
        amount: t.amount,
        name: t.title == null || t.title === '' ? loan.name : t.title,
        type: t.type === TransactionType.INCOME ? LoanType.BORROW : LoanType.LEND,
        accountId: t.accountId,
      };
      await transaction(async (tx) => {
        if (newLoanRecords != null) await loanRecords.saveMany(newLoanRecords, tx);
        await loans.save(modifiedLoan, tx);
      });
    }
  }
  onBackgroundProcessingEnd();
}

// ---------------------------------------------------------------- loan records (Kotlin LTLoanRecordMapper)

/** The new record's amount in the loan account's currency (null when the currencies match). */
export async function convertedAmountForNewRecord(
  data: NewLoanRecordData,
  loanAccountId: string | null,
): Promise<number | null> {
  return computeConvertedAmount(
    null,
    null,
    0.0,
    data.account?.id ?? null,
    data.amount,
    loanAccountId,
    await fetchAccounts(),
  );
}

/** The edited record's amount in the loan account's currency. */
export async function convertedAmountForEditedRecord(
  loanAccountId: string | null,
  newLoanRecord: LoanRecord,
  oldLoanRecord: LoanRecord,
  reCalculateLoanAmount: boolean,
  db: Db = appDb,
): Promise<number | null> {
  return computeConvertedAmount(
    oldLoanRecord.accountId,
    oldLoanRecord.convertedAmount,
    oldLoanRecord.amount,
    newLoanRecord.accountId,
    newLoanRecord.amount,
    loanAccountId,
    await fetchAccounts(db),
    reCalculateLoanAmount,
    db,
  );
}

export async function createAssociatedLoanRecordTransaction(
  loan: Loan,
  loanRecordId: string,
  data: NewLoanRecordData,
  db: Db = appDb,
): Promise<void> {
  await updateAssociatedTransaction(
    {
      createTransaction: data.createLoanRecordTransaction,
      loanRecordId,
      loanId: loan.id,
      amount: data.amount,
      loanType: loan.type,
      selectedAccountId: data.account?.id ?? null,
      title: data.note,
      time: data.dateTime,
      isLoanRecord: true,
      transaction: null,
      loanRecordType: data.loanRecordType,
    },
    db,
  );
}

export async function editAssociatedLoanRecordTransaction(
  loan: Loan,
  loanRecord: LoanRecord,
  createLoanRecordTransaction: boolean,
  db: Db = appDb,
): Promise<void> {
  const associated = await transactions.findLoanRecordTransaction(loanRecord.id, db);
  await updateAssociatedTransaction(
    {
      createTransaction: createLoanRecordTransaction,
      loanRecordId: loanRecord.id,
      loanId: loan.id,
      amount: loanRecord.amount,
      loanType: loan.type,
      selectedAccountId: loanRecord.accountId,
      title: loanRecord.note,
      time: loanRecord.dateTime,
      isLoanRecord: true,
      transaction: associated,
      loanRecordType: loanRecord.loanRecordType,
    },
    db,
  );
}

export function deleteAssociatedLoanRecordTransaction(loanRecordId: string, db: Db = appDb): Promise<void> {
  return deleteAssociatedTransactions(null, loanRecordId, db);
}

/**
 * Kotlin `updateAssociatedLoanRecord`: an edited record transaction updates its record (amount, note = title, date,
 * account, converted amount).
 */
async function updateAssociatedLoanRecord(
  t: Transaction,
  onBackgroundProcessingStart: () => void,
  onBackgroundProcessingEnd: () => void,
): Promise<void> {
  const loanId = t.loanId;
  const loanRecordId = t.loanRecordId;
  if (loanId == null || loanRecordId == null) return;

  onBackgroundProcessingStart();
  const loanRecord = await loanRecords.findById(loanRecordId);
  const loan = loanRecord != null ? await loans.findById(loanId) : null;
  if (loanRecord != null && loan != null) {
    const convertedAmount = await computeConvertedAmount(
      loanRecord.accountId,
      loanRecord.convertedAmount,
      loanRecord.amount,
      t.accountId,
      t.amount,
      loan.accountId,
      await fetchAccounts(),
    );
    await loanRecords.save({
      ...loanRecord,
      amount: t.amount,
      note: t.title,
      dateTime: t.dateTime ?? loanRecord.dateTime,
      accountId: t.accountId,
      convertedAmount,
    });
  }
  onBackgroundProcessingEnd();
}

// ---------------------------------------------------------------- edited transactions (Kotlin LoanTransactionsLogic)

/**
 * Kotlin `updateAssociatedLoanData(transaction, onStart, onEnd, accountsChanged)`: re-syncs the transaction's loan (a
 * loan transaction) or loan record (a record transaction) with the edited transaction; `onStart` / `onEnd` bracket
 * the recalculation.
 */
export async function updateAssociatedLoanData(
  t: Transaction | null,
  onBackgroundProcessingStart: () => void = () => {},
  onBackgroundProcessingEnd: () => void = () => {},
  accountsChanged: boolean = true,
): Promise<void> {
  if (t == null) return;

  if (t.loanId != null && t.loanRecordId == null) {
    await updateAssociatedLoan(t, onBackgroundProcessingStart, onBackgroundProcessingEnd, accountsChanged);
  } else if (t.loanId != null && t.loanRecordId != null) {
    await updateAssociatedLoanRecord(t, onBackgroundProcessingStart, onBackgroundProcessingEnd);
  }
}
