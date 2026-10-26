/**
 * Accounts as the app uses them (Kotlin `AccountRepository` + `AccountMapper`): the table rows the old domain mapping
 * accepted, normalized like the domain `Account` — deleted rows and blank names are left out, the name is trimmed,
 * the currency is the trimmed upper-case code (an account without a valid one gets the base currency) and the icon is
 * trimmed + lower case (null when invalid). Writes store an account the way `toEntity` did (`isSynced = true`,
 * `isDeleted = false`).
 */
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { currencyCode } from '@fern/core/money/currency';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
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

/** The valid accounts in `orderNum` order and by id; kept until the next write to `accounts` / `settings`. */
const validAccounts = cachedRead([accounts.ACCOUNTS_TABLE, SETTINGS_TABLE], async (db) => {
  const [rows, baseCurrency] = await Promise.all([accounts.findAll(false, db), getBaseCurrency(db)]);
  const list = rows.flatMap((row) => toValidAccount(row, baseCurrency) ?? []);
  return { list, byId: new Map(list.map((it) => [it.id, it])) as ReadonlyMap<string, ValidAccount> };
});

/** Kotlin `AccountRepository.findAll()`: the valid accounts by `orderNum`. */
export async function findAllAccounts(db: Db = appDb): Promise<ValidAccount[]> {
  return [...(await validAccounts(db)).list];
}

/** The valid accounts by id (what `AccountRepository.findById` finds). */
export async function validAccountsById(db: Db = appDb): Promise<ReadonlyMap<string, ValidAccount>> {
  return (await validAccounts(db)).byId;
}

/** Kotlin `AccountRepository.findById(id)` */
export async function findAccount(id: string, db: Db = appDb): Promise<ValidAccount | null> {
  return (await validAccounts(db)).byId.get(id) ?? null;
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
