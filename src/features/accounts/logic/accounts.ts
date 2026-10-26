/**
 * Accounts as the app uses them (Kotlin `AccountRepository` + `AccountMapper`): the table rows the old domain mapping
 * accepted, normalized like the domain `Account` — deleted rows and blank names are left out, the name is trimmed,
 * the currency is the trimmed upper-case code (an account without a valid one gets the base currency) and the icon is
 * trimmed + lower case (null when invalid). Writes store an account the way `toEntity` did (`isSynced = true`,
 * `isDeleted = false`).
 */
import { appDb, type Db } from '@fern/core/db/database';
import { currencyCode } from '@fern/core/money/currency';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import * as accounts from '../data/accounts';
import type { Account } from '../data/accounts';

export type { Account };

/** An account the domain mapping accepted; its `currency` is always set. */
export interface ValidAccount extends Account {
  readonly currency: string;
}

/** Kotlin `AccountMapper.toDomain` (null = `Either.Left`). */
export function toValidAccount(row: Account, baseCurrency: string): ValidAccount | null {
  if (row.isDeleted) return null;
  const name = notBlankTrimmed(row.name);
  if (name == null) return null;
  return {
    ...row,
    name,
    currency: (row.currency != null ? currencyCode(row.currency) : null) ?? baseCurrency,
    icon: iconAsset(row.icon),
  };
}

/** Kotlin `AccountMapper.toEntity`: the row the repository writes for an account. */
export function accountRow(account: Account): Account {
  return { ...account, isSynced: true, isDeleted: false };
}

/** Kotlin `AccountRepository.findAll()`: the valid accounts by `orderNum`. */
export async function findAllAccounts(db: Db = appDb): Promise<ValidAccount[]> {
  const [rows, baseCurrency] = await Promise.all([accounts.findAll(false, db), getBaseCurrency(db)]);
  return rows.flatMap((row) => toValidAccount(row, baseCurrency) ?? []);
}

/** The valid accounts by id (what `AccountRepository.findById` finds). */
export async function validAccountsById(db: Db = appDb): Promise<Map<string, ValidAccount>> {
  return new Map((await findAllAccounts(db)).map((it) => [it.id, it]));
}

/** Kotlin `AccountRepository.findById(id)` */
export async function findAccount(id: string, db: Db = appDb): Promise<ValidAccount | null> {
  const row = await accounts.findById(id, db);
  return row != null ? toValidAccount(row, await getBaseCurrency(db)) : null;
}

/** Kotlin `AccountRepository.save(account)` */
export async function saveAccount(account: Account, db: Db = appDb): Promise<void> {
  await accounts.save(accountRow(account), db);
}

/** Kotlin `AccountRepository.saveMany(accounts)` */
export async function saveAccounts(values: readonly Account[], db: Db = appDb): Promise<void> {
  await accounts.saveMany(values.map(accountRow), db);
}

/** Kotlin `AccountRepository.deleteById(id)` */
export async function deleteAccount(id: string, db: Db = appDb): Promise<void> {
  await accounts.deleteById(id, db);
}

/** Kotlin `AccountRepository.deleteAll()` */
export async function deleteAllAccounts(db: Db = appDb): Promise<void> {
  await accounts.deleteAll(db);
}
