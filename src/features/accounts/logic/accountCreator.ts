/**
 * Creating and editing an account (Kotlin `AccountCreator`): the account row plus the "Adjust balance" transaction
 * that gives it the entered balance — written together (one database transaction).
 */
import * as Crypto from 'expo-crypto';
import { transaction } from '@fern/core/db/database';
import { currencyCode } from '@fern/core/money/currency';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import * as accounts from '../data/accounts';
import { saveAccount, type Account } from './accounts';
import { adjustBalance, calculateAccountBalance, toDomainAccountStrict } from './walletAccount';

/** What the account sheet creates (Kotlin `CreateAccountData`; `color` is the ARGB int, `Color.toArgb()`). */
export interface CreateAccountData {
  readonly name: string;
  readonly currency: string;
  readonly color: number;
  readonly icon: string | null;
  readonly balance: number;
  readonly includeBalance: boolean;
}

/** Kotlin `Double?.nextOrderNum()` */
const nextOrderNum = (max: number | null): number => (max != null ? max + 1 : 0.0);

/**
 * Kotlin `createAccount(data)`: saves a new account last in the list and an income / expense that brings its balance
 * from 0 to `data.balance`. Nothing happens for a blank name or an invalid currency code.
 */
export async function createAccount(data: CreateAccountData): Promise<void> {
  const name = notBlankTrimmed(data.name);
  if (name == null) return;
  const currency = currencyCode(data.currency);
  if (currency == null) return;

  await transaction(async (tx) => {
    const account: Account = {
      name,
      currency,
      color: data.color,
      icon: iconAsset(data.icon),
      orderNum: nextOrderNum(await accounts.findMaxOrderNum(tx)),
      includeInBalance: data.includeBalance,
      isSynced: true,
      isDeleted: false,
      id: Crypto.randomUUID(),
    };
    await saveAccount(account, tx);
    await adjustBalance(account, 0.0, data.balance, undefined, tx);
  });
}

/**
 * Kotlin `editAccount(account, newBalance)`: saves the account the way the domain mapping stores it (name trimmed,
 * currency upper-case, icon normalized; nothing happens when it doesn't map) and adjusts its balance to `newBalance`.
 */
export async function editAccount(account: Account, newBalance: number): Promise<void> {
  const updatedAccount: Account = { ...account, isSynced: false };
  const valid = await toDomainAccountStrict(account);
  if (valid == null) return;

  await transaction(async (tx) => {
    await saveAccount(valid, tx);
    await adjustBalance(updatedAccount, await calculateAccountBalance(updatedAccount, tx), newBalance, undefined, tx);
  });
}
