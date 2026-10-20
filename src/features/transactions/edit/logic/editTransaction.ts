/**
 * Create / edit a transaction (Kotlin `EditTransactionViewModel`): load the transaction (or a new one prefilled from
 * the screen arguments), the derived display values (exchange-rate card, loan caption), transfer validation, and the
 * writes (save, duplicate, delete, tag associations).
 *
 * The transaction is written the way the old repository path wrote it (legacy `Transaction` → domain `Transaction` →
 * entity, see `TransactionMapper`): `repositoryForm` reproduces that round trip — invalid transactions (zero amount,
 * no time, missing / deleted account, transfer without a distinct destination) aren't written, titles are trimmed
 * (blank → null), non-transfers lose `toAccountId`/`toAmount`, a settled transaction loses its due date, `isSynced`
 * becomes true and `attachmentUrl` null. Reading a transaction for editing goes through the same round trip (Kotlin
 * `TrnByIdAct`), so an invalid one opens as a new transaction.
 */
import * as Crypto from 'expo-crypto';
import { Instant } from '@js-joda/core';
import { t } from '@ivy/core/i18n';
import type { Category as DomainCategory } from '@ivy/data/model/Category';
import { TagId } from '@ivy/data/model/Tag';
import * as accounts from '@ivy/features/accounts/data/accounts';
import { findCategory, loadCategories } from '@ivy/features/planned/logic/categories';
import * as loans from '@ivy/features/loans/data/loans';
import * as tags from '@ivy/features/tags/data/tags';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { TransactionType, type Transaction } from '@ivy/features/transactions/data/transactions';
import { toBigDecimal } from '@ivy/java/math';

export { TransactionType, type Transaction };
export type Account = accounts.Account;

/** What the screen's arguments ask for (Kotlin `EditTransactionScreen`). */
export interface EditTransactionArgs {
  readonly initialTransactionId: string | null;
  readonly type: TransactionType;
  readonly accountId: string | null;
  readonly categoryId: string | null;
}

// ---------------------------------------------------------------- the repository round trip

/** An account the domain mapper accepts (Kotlin `AccountRepository.findById` → non-null). */
async function isValidAccount(id: string): Promise<boolean> {
  const account = await accounts.findById(id);
  return account != null && !account.isDeleted && account.name.trim().length > 0;
}

const isPositive = (value: number): boolean => value > 0.0 && Number.isFinite(value);
const notBlankTrimmed = (value: string | null): string | null => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
};

/**
 * Kotlin `TransactionMapper.toDomain(entity)` then `toEntity()`: the row the old repository wrote / read for `t`, or
 * null when the domain mapping fails (the transaction isn't written / isn't found).
 */
export async function repositoryForm(t: Transaction): Promise<Transaction | null> {
  if (t.isDeleted) return null;
  const time = t.dateTime ?? t.dueDate;
  if (time == null) return null;
  if (!(await isValidAccount(t.accountId))) return null;
  if (!isPositive(t.amount)) return null;

  let toAccountId: string | null = null;
  let toAmount: number | null = null;
  if (t.type === TransactionType.TRANSFER) {
    if (t.toAccountId == null) return null;
    if (t.accountId === t.toAccountId) return null; // self transfers aren't allowed
    if (!(await isValidAccount(t.toAccountId))) return null;
    toAccountId = t.toAccountId;
    toAmount = t.toAmount != null && isPositive(t.toAmount) ? t.toAmount : t.amount;
  }

  const settled = t.dateTime != null;
  return {
    accountId: t.accountId,
    type: t.type,
    amount: t.amount,
    toAccountId,
    toAmount,
    title: notBlankTrimmed(t.title),
    description: notBlankTrimmed(t.description),
    dateTime: settled ? time : null,
    categoryId: t.categoryId,
    dueDate: settled ? null : time,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidForDateTime,
    attachmentUrl: null,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: true,
    isDeleted: false,
    id: t.id,
  };
}

/** Kotlin `transactionRepo.save(toDomain(transaction))`: nothing is written when the mapping fails. */
export async function writeTransaction(t: Transaction): Promise<void> {
  const row = await repositoryForm(t);
  if (row != null) await transactions.save(row);
}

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
export async function loadSortedCategories(ascending: boolean): Promise<DomainCategory[]> {
  const list = await loadCategories();
  if (!ascending) return list;
  return [...list].sort((a, b) => (a.name.value < b.name.value ? -1 : a.name.value > b.name.value ? 1 : 0));
}

export { findCategory };

// ---------------------------------------------------------------- exchange rate card

/** Kotlin `CustomExchangeRateState` */
export interface ExchangeRateState {
  readonly showCard: boolean;
  readonly toCurrencyCode: string | null;
  readonly fromCurrencyCode: string | null;
  readonly exchangeRate: number;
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
 * Kotlin `display()`: the card of a loaded transaction. The rate is `toAmount / amount` in `BigDecimal` (keeps the
 * scale of `toAmount`, HALF_EVEN), the destination currency is looked up in the account list.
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
    exchangeRate: toBigDecimal(toAmount).div(toBigDecimal(transaction.amount)).toDouble(),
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
  convertAmount: (baseCurrency: string, amount: number, from: string, to: string) => Promise<number>,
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
      : await convertAmount(baseCurrency, 1.0, fromCurrency, toCurrency));
  return {
    state: {
      showCard: true,
      toCurrencyCode: toCurrency,
      fromCurrencyCode: fromCurrency,
      exchangeRate,
      convertedAmount: exchangeRate * input.amount,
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
  tagIds: readonly TagId[],
  now: Instant,
): Promise<string> {
  const id = Crypto.randomUUID();
  await writeTransaction({ ...loaded, id, dateTime: now });
  for (const tagId of await existingTagIds(tagIds)) await associateTag(id, tagId);
  return id;
}

// ---------------------------------------------------------------- tag associations

/** A tag the domain mapper accepts (Kotlin `TagMapper.toDomain`: the name must not be blank). */
const validTag = (tag: tags.Tag): boolean => tag.name.trim().length > 0;

/** Kotlin `tagRepository.findByIds(ids)`: the ids of the tags that still exist. */
async function existingTagIds(ids: readonly TagId[]): Promise<TagId[]> {
  if (ids.length === 0) return [];
  const found = await tags.findByIds(ids.map((it) => it.value));
  return ids.filter((id) => found.some((tag) => tag.id === id.value && validTag(tag)));
}

/** Kotlin `tagRepository.findByAssociatedId(id).map { it.id }` */
export async function associatedTagIds(transactionId: string): Promise<TagId[]> {
  return (await tags.findTagsByAssociatedId(transactionId)).filter(validTag).map((tag) => TagId(tag.id));
}

/** Kotlin `tagRepository.associateTagToEntity(associationId, tagId)` */
export async function associateTag(transactionId: string, tagId: TagId): Promise<void> {
  await tags.saveAssociation({
    tagId: tagId.value,
    associatedId: transactionId,
    lastSyncedTime: Instant.EPOCH,
    isDeleted: false,
  });
}

/** Kotlin `tagRepository.removeTagAssociation(associationId, tagId)` */
export async function removeTagAssociation(transactionId: string, tagId: TagId): Promise<void> {
  await tags.deleteAssociation(tagId.value, transactionId);
}
