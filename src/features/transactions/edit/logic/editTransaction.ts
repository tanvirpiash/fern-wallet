/**
 * Create / edit a transaction (Kotlin `EditTransactionViewModel`): load the transaction (or a new one prefilled from
 * the screen arguments), the derived display values (exchange-rate card, loan caption), transfer validation, and the
 * writes (save, duplicate, delete, tag associations).
 *
 * The transaction is written the way the old repository path wrote it (legacy `Transaction` → domain `Transaction` →
 * entity): `repositoryForm` / `writeTransaction` (`../../logic/transactionRules`) reproduce that round trip — invalid
 * transactions (zero amount, no time, missing / deleted account, transfer without a distinct destination) aren't
 * written, titles are trimmed (blank → null), non-transfers lose `toAccountId`/`toAmount`, a settled transaction loses
 * its due date, `isSynced` becomes true and `attachmentUrl` null. Reading a transaction for editing goes through the
 * same round trip (Kotlin `TrnByIdAct`), so an invalid one opens as a new transaction.
 */
import * as Crypto from 'expo-crypto';
import type { Instant } from '@js-joda/core';
import { appDb, type Db, transaction } from '@fern/core/db/database';
import { t } from '@fern/core/i18n';
import { notBlankTrimmed } from '@fern/core/values';
import type * as accounts from '@fern/features/accounts/data/accounts';
import { findAllCategories, findCategory, type Category } from '@fern/features/categories/logic/categories';
import * as loans from '@fern/features/loans/data/loans';
import { updateAssociatedLoanData } from '@fern/features/loans/logic/loanTransactions';
import {
  associateTag,
  removeTagAssociation,
  findAllTags,
  findTagsByIds,
  findTagsByText,
  findTagsOf,
  newTag,
  saveTag,
  type Tag,
} from '@fern/features/tags/logic/tags';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType, type Transaction } from '@fern/features/transactions/data/transactions';
import { repositoryForm, writeTransaction } from '@fern/features/transactions/logic/transactionRules';
import { Money } from '@fern/core/money/decimal';
import { decimalPlaces } from '@fern/core/money/currency';

export { TransactionType, type Transaction };
export { repositoryForm, writeTransaction };
export {
  associateTag,
  deleteTag,
  findAllTags,
  removeTagAssociation,
  saveTag,
  type Tag,
} from '@fern/features/tags/logic/tags';
export type { Category };
export type Account = accounts.Account;

/** What the screen's arguments ask for (Kotlin `EditTransactionScreen`). */
export interface EditTransactionArgs {
  readonly initialTransactionId: string | null;
  readonly type: TransactionType;
  readonly accountId: string | null;
  readonly categoryId: string | null;
}

// ---------------------------------------------------------------- the repository round trip

/**
 * Kotlin `TrnByIdAct` (repository read → domain → legacy model): the transaction to edit, or null when it doesn't
 * exist or doesn't map. `toAmount` defaults to the amount (legacy model).
 */
export async function loadTransaction(id: string): Promise<Transaction | null> {
  const row = await transactions.findById(id);
  const mapped = row != null ? await repositoryForm(row) : null;
  return mapped != null ? { ...mapped, toAmount: mapped.toAmount ?? mapped.amount } : null;
}

// ---------------------------------------------------------------- start

/** Kotlin `Transaction(accountId, categoryId, type, amount = 0, toAmount = 0)`: a new transaction (random id). */
export function newTransaction(accountId: string, categoryId: string | null, type: TransactionType): Transaction {
  return {
    accountId,
    type,
    amount: 0.0,
    toAccountId: null,
    toAmount: 0.0,
    title: null,
    description: null,
    dateTime: null,
    categoryId,
    dueDate: null,
    recurringRuleId: null,
    paidForDateTime: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
}

/** Kotlin `defaultAccountId`: the screen's account, else the last selected one (if it still exists), else the first. */
export function defaultAccountId(
  args: EditTransactionArgs,
  accountList: readonly Account[],
  lastSelectedAccountId: string | null,
): string {
  if (args.accountId != null) return args.accountId;
  if (lastSelectedAccountId != null && accountList.some((it) => it.id === lastSelectedAccountId)) {
    return lastSelectedAccountId;
  }
  const first = accountList[0];
  if (first == null) throw new Error('List is empty.');
  return first.id;
}

/** Kotlin `sortCategories()`: by `orderNum`, or by name when "sort categories ascending" is on. */
export async function loadSortedCategories(ascending: boolean): Promise<Category[]> {
  const list = await findAllCategories();
  if (!ascending) return list;
  return [...list].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export { findCategory };

// ---------------------------------------------------------------- exchange rate card

/** Kotlin `CustomExchangeRateState` */
export interface ExchangeRateState {
  readonly showCard: boolean;
  readonly toCurrencyCode: string | null;
  readonly fromCurrencyCode: string | null;
  /** null = no stored rate for the pair: the user must set one before saving (user decision 2026-10-25) */
  readonly exchangeRate: number | null;
  readonly convertedAmount: number | null;
}

export const NO_EXCHANGE_RATE: ExchangeRateState = {
  showCard: false,
  toCurrencyCode: null,
  fromCurrencyCode: null,
  exchangeRate: 1.0,
  convertedAmount: null,
};

/**
 * Kotlin `display()`: the card of a loaded transaction. The rate is `toAmount / amount` (34 significant digits;
 * Kotlin's `/` kept the scale of `toAmount`: 6.7 / 1000.0 = 0.0), the destination currency is looked up in the account
 * list.
 */
export function loadedExchangeRate(
  transaction: Transaction,
  accountList: readonly Account[],
  account: Account | null,
  currency: string,
): ExchangeRateState {
  if (transaction.toAccountId == null) return NO_EXCHANGE_RATE;
  const toAmount = transaction.toAmount ?? transaction.amount;
  const toAccountCurrency = accountList.find((acc) => acc.id === transaction.toAccountId)?.currency ?? null;
  return {
    showCard: toAccountCurrency !== (account?.currency ?? null),
    exchangeRate: Money.of(toAmount).divPrecise(Money.of(transaction.amount)).toNumber(),
    convertedAmount: toAmount,
    toCurrencyCode: toAccountCurrency,
    fromCurrencyCode: currency,
  };
}

/**
 * Kotlin `updateCustomExchangeRateState(...)`: the new card after a change of the accounts / amount / rate. `save` is
 * true when the card is shown (Kotlin then saves in edit mode); without two accounts in different currencies the card
 * is reset and nothing is saved.
 */
export async function nextExchangeRate(
  input: {
    readonly current: ExchangeRateState;
    readonly toAccount: Account | null;
    readonly fromAccount: Account | null;
    readonly amount: number;
    readonly baseCurrency: string;
    readonly exchangeRate: number | null;
    readonly resetRate: boolean;
  },
  convertAmount: (baseCurrency: string, amount: number, from: string, to: string) => Promise<number | null>,
): Promise<{ readonly state: ExchangeRateState; readonly save: boolean }> {
  const { current, toAccount, fromAccount, baseCurrency } = input;
  const toCurrency = toAccount?.currency ?? baseCurrency;
  const fromCurrency = fromAccount?.currency ?? baseCurrency;
  if (toAccount == null || fromAccount == null || toCurrency === fromCurrency) {
    return { state: NO_EXCHANGE_RATE, save: false };
  }
  const sameCurrencies =
    current.showCard && toCurrency === current.toCurrencyCode && fromCurrency === current.fromCurrencyCode;
  const exchangeRate =
    input.exchangeRate ??
    (sameCurrencies && !input.resetRate
      ? current.exchangeRate
      : // no stored rate: the card starts empty and the transfer can't be saved until the user sets a rate (Kotlin
        // used 1, i.e. 100 USD → 100 JPY)
        await convertAmount(baseCurrency, 1.0, fromCurrency, toCurrency));
  return {
    state: {
      showCard: true,
      toCurrencyCode: toCurrency,
      fromCurrencyCode: fromCurrency,
      exchangeRate,
      // whole cents of the destination currency (HALF_EVEN; Kotlin stored `rate * amount` as is, e.g. 92.293493 EUR)
      convertedAmount:
        exchangeRate != null
          ? Money.of(exchangeRate).times(Money.of(input.amount)).setScale(decimalPlaces(toCurrency)).toNumber()
          : null,
    },
    save: true,
  };
}

// ---------------------------------------------------------------- loan caption

/** Kotlin `EditTransactionDisplayLoan` */
export interface LoanDisplay {
  readonly isLoan: boolean;
  readonly isLoanRecord: boolean;
  readonly loanCaption: string | null;
  readonly loanWarningDescription: string;
}

export const NO_LOAN: LoanDisplay = {
  isLoan: false,
  isLoanRecord: false,
  loanCaption: null,
  loanWarningDescription: '',
};

/** Kotlin `getDisplayLoanHelper(trans)`: the caption / warning of a loan (record) transaction. */
export async function loadLoanDisplay(transaction: Transaction): Promise<LoanDisplay> {
  if (transaction.loanId == null) return NO_LOAN;
  const loan = await loans.findById(transaction.loanId);
  if (loan == null) return NO_LOAN;
  const isLoanRecord = transaction.loanRecordId != null;
  return {
    isLoan: true,
    isLoanRecord,
    loanCaption: isLoanRecord
      ? t('this_transaction_is_associated_with_loan_record', loan.name)
      : t('this_transaction_is_associated_with_loan', loan.name),
    loanWarningDescription: isLoanRecord
      ? t('note_transaction_associated_with_loan_record_of_loan', loan.name)
      : t('note_you_are_trying_to_change_the_account_associated_with_the_loan', loan.name),
  };
}

// ---------------------------------------------------------------- save

/** The screen values `saveInternal` copies into the transaction. */
export interface SaveValues {
  readonly account: Account | null;
  readonly toAccount: Account | null;
  readonly convertedAmount: number | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly amount: number;
  readonly type: TransactionType;
  readonly dueDate: Instant | null;
  readonly paidFor: Instant | null;
  readonly categoryId: string | null;
}

/**
 * Kotlin `saveInternal`'s copy: the transaction with the screen's values; a transaction without a date and a due date
 * happens now. Throws `no accountId` without an account (Kotlin `error(...)`, only logged).
 */
export function transactionToSave(loaded: Transaction, values: SaveValues, now: Instant): Transaction {
  if (values.account == null) throw new Error('no accountId');
  return {
    ...loaded,
    accountId: values.account.id,
    toAccountId: values.toAccount?.id ?? null,
    toAmount: values.convertedAmount ?? values.amount,
    title: values.title?.trim() ?? null,
    description: values.description?.trim() ?? null,
    amount: values.amount,
    type: values.type,
    dueDate: values.dueDate,
    paidForDateTime: values.paidFor,
    dateTime: loaded.dateTime == null && values.dueDate == null ? now : loaded.dateTime,
    categoryId: values.categoryId,
    isSynced: false,
  };
}

/** Kotlin `kEquals(toAccount, account)` (data-class equality; two nulls are equal). */
function sameAccount(a: Account | null, b: Account | null): boolean {
  if (a == null || b == null) return a == b;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.currency === b.currency &&
    a.color === b.color &&
    a.icon === b.icon &&
    a.orderNum === b.orderNum &&
    a.includeInBalance === b.includeInBalance &&
    a.isSynced === b.isSynced &&
    a.isDeleted === b.isDeleted
  );
}

/**
 * Kotlin `validTransaction()`: `ok`, a transfer problem (toast text key), or `zeroAmount` (silently not saved).
 */
export function validateTransaction(
  type: TransactionType,
  account: Account | null,
  toAccount: Account | null,
  amount: number,
): 'ok' | 'zeroAmount' | 'msg_source_account_destination_account_same_for_transfer' | 'msg_select_account_to_transfer' {
  if (type === TransactionType.TRANSFER && sameAccount(toAccount, account)) {
    return 'msg_source_account_destination_account_same_for_transfer';
  }
  if (type === TransactionType.TRANSFER && toAccount == null) return 'msg_select_account_to_transfer';
  if (amount === 0.0) return 'zeroAmount';
  return 'ok';
}

// ---------------------------------------------------------------- delete / duplicate

/** Kotlin `delete()` (tag associations stay, like Kotlin). */
export async function deleteTransaction(id: string): Promise<void> {
  await transactions.deleteById(id);
}

/**
 * Kotlin `duplicate()`: a copy with a new id that happened now, plus the existing tags of the original.
 * Resolves the new id.
 */
export async function duplicateTransaction(
  loaded: Transaction,
  tagIds: readonly string[],
  now: Instant,
): Promise<string> {
  const id = Crypto.randomUUID();
  await writeTransaction({ ...loaded, id, dateTime: now });
  for (const tag of await findTagsByIds(tagIds)) await associateTag(id, tag.id);
  return id;
}

// ---------------------------------------------------------------- tag associations

/**
 * The editor's Save: the transaction, the tags picked in the form and — for a loan (record) transaction — its loan or
 * record (`updateAssociatedLoanData`), all in one database transaction: a failure anywhere leaves all of them as they
 * were (the loan used to be committed first, on its own). The form keeps its tags until then, so closing it without
 * saving leaves the stored links (none for a new one) as they were. Links to tags no longer picked are removed; tags
 * deleted meanwhile are skipped; a transaction that isn't stored (invalid) changes nothing.
 * `accountsChanged`: the account was changed in the form (the loan's records get their converted amounts again).
 */
export async function saveEditedTransaction(
  t: Transaction,
  tagIds: readonly string[],
  accountsChanged: boolean,
): Promise<void> {
  await transaction(async (tx) => {
    const row = await repositoryForm(t, tx);
    if (row == null) return;
    // the loan follows the form's values (Kotlin passed the transaction before the repository form)
    if (t.loanId != null) await updateAssociatedLoanData(t, accountsChanged, tx);
    await transactions.save(row, tx);
    const stored = new Set(await associatedTagIds(row.id, tx));
    const wanted = (await findTagsByIds(tagIds, tx)).map((tag) => tag.id);
    for (const id of stored) if (!wanted.includes(id)) await removeTagAssociation(row.id, id, tx);
    for (const id of wanted) if (!stored.has(id)) await associateTag(row.id, id, tx);
  });
}

/** Kotlin `tagRepository.findByAssociatedId(id).map { it.id }` */
export async function associatedTagIds(transactionId: string, db: Db = appDb): Promise<string[]> {
  return (await findTagsOf(transactionId, db)).map((tag) => tag.id);
}

/** Kotlin `onTagSearch` body: tags whose name contains the lower-cased, trimmed query; every tag when blank. */
export async function searchTags(query: string, lowerCase: (s: string) => string): Promise<Tag[]> {
  const text = notBlankTrimmed(lowerCase(query));
  return text != null ? findTagsByText(text) : findAllTags();
}

/** Kotlin `onTagSaved`: creates the tag (lower-cased, trimmed name); a blank name creates nothing (false). */
export async function createTag(name: string, lowerCase: (s: string) => string): Promise<boolean> {
  const tagName = notBlankTrimmed(lowerCase(name));
  if (tagName == null) return false;
  await saveTag(newTag(tagName));
  return true;
}
