/**
 * What the CSV importer reads and writes. Accounts, categories and transactions are stored the way the Kotlin
 * importers stored them through the repositories: their domain rules (trimmed non-blank names, currency codes, icons,
 * positive amounts, transfer accounts) decide what gets stored (`accounts` / `categories` logic,
 * `transactionRules.writeTransaction`). Plain table reads use the data modules.
 */
import * as Crypto from 'expo-crypto';
import type { Db } from '@fern/core/db/database';
import { currencyCode } from '@fern/core/money/currency';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import { findAll as findAllAccounts, findMaxOrderNum } from '@fern/features/accounts/data/accounts';
import { saveAccount } from '@fern/features/accounts/logic/accounts';
import { findAllCategories, findMaxCategoryOrderNum, saveCategory } from '@fern/features/categories/logic/categories';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import { saveMany as saveTransactionRows } from '@fern/features/transactions/data/transactions';
import { toRepositoryForm, type Transaction } from '@fern/features/transactions/logic/transactionRules';
import type { ImportedTransaction } from './csvImporter';

/** An account or category as the importer matches it (by name, ignoring case). */
export interface NamedItem {
  readonly id: string;
  readonly name: string;
}

/** An account as the importer matches it: by name, ignoring case, and by currency when the CSV has one. */
export interface ImportAccount extends NamedItem {
  /** as stored (null = the base currency) */
  readonly currency: string | null;
}

/** The accounts (not deleted), by order number. */
export async function loadAccounts(db: Db): Promise<ImportAccount[]> {
  return (await findAllAccounts(false, db)).map((it) => ({ id: it.id, name: it.name, currency: it.currency }));
}

/** The valid categories (`CategoryRepository.findAll`), by order number. */
export async function loadCategories(db: Db): Promise<NamedItem[]> {
  return (await findAllCategories(db)).map((it) => ({ id: it.id, name: it.name }));
}

export async function loadBaseCurrency(db: Db): Promise<string> {
  return (await findSettings(db)).currency;
}

export interface NewAccount {
  readonly name: string;
  readonly currency: string;
  readonly color: number;
  readonly icon: string | null;
  /** null = after the last account */
  readonly orderNum: number | null;
}

/** Kotlin `Double?.nextOrderNum()`: max + 1, or 0 when there is none. */
const nextOrderNum = (max: number | null): number => (max != null ? max + 1 : 0.0);

/**
 * Saves a new account (Kotlin legacy `Account.toDomainAccount` → `AccountRepository.save`); resolves its id, or null
 * when it isn't a valid account (blank name, blank currency code).
 */
export async function createAccount(data: NewAccount, db: Db): Promise<string | null> {
  const orderNum = data.orderNum ?? nextOrderNum(await findMaxOrderNum(db));
  const name = notBlankTrimmed(data.name);
  const currency = currencyCode(data.currency);
  if (name == null || currency == null) return null;
  const id = Crypto.randomUUID();
  await saveAccount(
    {
      name,
      currency,
      color: data.color,
      icon: iconAsset(data.icon),
      orderNum,
      includeInBalance: true,
      isSynced: true,
      isDeleted: false,
      id,
    },
    db,
  );
  return id;
}

export interface NewCategory {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  /** null = after the last category */
  readonly orderNum: number | null;
}

/**
 * Saves a new category; resolves it (trimmed name), or null when the name is blank. Without an `orderNum` it goes
 * after the highest one (Kotlin quirk kept: `findMaxOrderNum()` is 0 without categories, so the first gets 1).
 */
export async function createCategory(data: NewCategory, db: Db): Promise<NamedItem | null> {
  const name = notBlankTrimmed(data.name);
  if (name == null) return null;
  const id = Crypto.randomUUID();
  await saveCategory(
    {
      name,
      color: data.color,
      icon: iconAsset(data.icon),
      orderNum: data.orderNum ?? nextOrderNum(await findMaxCategoryOrderNum(db)),
      isSynced: true,
      isDeleted: false,
      id,
    },
    db,
  );
  return { id, name };
}

/**
 * The row an imported transaction is stored as, like the Kotlin importers (legacy transaction → entity → domain →
 * repository); null when the domain rejects it (e.g. a transfer to the same account, or without a destination).
 * `isValidAccount`: the accounts the domain accepts, read once for all of them (the import created its accounts before).
 */
export function transactionRow(
  transaction: ImportedTransaction,
  isValidAccount: (id: string) => boolean,
): Transaction | null {
  return toRepositoryForm(transactionOf(transaction), isValidAccount);
}

export async function saveTransactions(rows: readonly Transaction[], db: Db): Promise<void> {
  if (rows.length > 0) await saveTransactionRows(rows, db);
}

function transactionOf(transaction: ImportedTransaction): Transaction {
  return {
    accountId: transaction.accountId,
    type: transaction.type,
    amount: transaction.amount,
    toAccountId: transaction.toAccountId,
    toAmount: transaction.toAmount,
    title: transaction.title,
    description: transaction.description,
    dateTime: transaction.dateTime,
    categoryId: transaction.categoryId,
    dueDate: transaction.dueDate,
    recurringRuleId: null,
    paidForDateTime: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    id: transaction.id,
  };
}
