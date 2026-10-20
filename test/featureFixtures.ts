/**
 * Seed data for feature tests that run legacy code through `runLegacy`: an in-memory database plus the app runtime
 * (built once per test file from the production `IvyAndroidApp.appLayer()`).
 */
import { Instant } from '@js-joda/core';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { saveMany as saveAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import { saveMany as saveCategories, type Category } from '@ivy/features/categories/data/categories';
import { saveRates } from '@ivy/features/exchange-rates/data/exchangeRates';
import { save as saveSettings, Theme } from '@ivy/features/settings/data/settings';
import {
  saveMany as saveTransactions,
  TransactionType,
  type Transaction,
} from '@ivy/features/transactions/data/transactions';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { inMemoryIvyRoomDatabase } from './room/InMemoryRoom';

export const USD_ACCOUNT = '0a000000-0000-0000-0000-000000000001';
export const EUR_ACCOUNT = '0a000000-0000-0000-0000-000000000002';
export const FOOD = '0c000000-0000-0000-0000-000000000001';
export const CAR = '0c000000-0000-0000-0000-000000000002';

export function account(id: string, currency: string | null, orderNum: number): Account {
  return {
    name: `Account ${orderNum}`,
    currency,
    color: 0,
    icon: null,
    orderNum,
    includeInBalance: true,
    isSynced: false,
    isDeleted: false,
    id,
  };
}

export function category(id: string, name: string, orderNum: number): Category {
  return { name, color: 0, icon: null, orderNum, isSynced: false, isDeleted: false, id };
}

let trnCount = 0;

export function transaction(
  type: TransactionType,
  accountId: string,
  amount: number,
  categoryId: string | null,
  overrides: Partial<Transaction> = {},
): Transaction {
  trnCount += 1;
  return {
    accountId,
    type,
    amount,
    toAccountId: null,
    toAmount: null,
    title: null,
    description: null,
    dateTime: Instant.now(),
    categoryId,
    dueDate: null,
    recurringRuleId: null,
    paidForDateTime: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    id: `0e000000-0000-0000-0000-${String(trnCount).padStart(12, '0')}`,
    ...overrides,
  };
}

/**
 * Base currency USD, a USD and a EUR account (1 USD = 0.5 EUR), categories Food and Car, and this month's
 * transactions: Food expenses 30 USD + 10 EUR (= 20 USD), Food income 100 USD, Car expense 5 USD, an uncategorized
 * expense 7 USD, and a Food expense from last year (ignored).
 */
export async function seedWallet(): Promise<void> {
  await inMemoryIvyRoomDatabase();
  await initAppRuntime(IvyAndroidApp.appLayer());
  await saveSettings({
    theme: Theme.AUTO,
    currency: 'USD',
    bufferAmount: 0,
    name: '',
    isSynced: false,
    isDeleted: false,
    id: '05000000-0000-0000-0000-000000000001',
  });
  await saveAccounts([account(USD_ACCOUNT, 'USD', 0), account(EUR_ACCOUNT, 'EUR', 1)]);
  await saveCategories([category(FOOD, 'Food', 0), category(CAR, 'Car', 1)]);
  await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false }]);
  await saveTransactions([
    transaction(TransactionType.EXPENSE, USD_ACCOUNT, 30, FOOD),
    transaction(TransactionType.EXPENSE, EUR_ACCOUNT, 10, FOOD),
    transaction(TransactionType.INCOME, USD_ACCOUNT, 100, FOOD),
    transaction(TransactionType.EXPENSE, USD_ACCOUNT, 5, CAR),
    transaction(TransactionType.EXPENSE, USD_ACCOUNT, 7, null),
    transaction(TransactionType.EXPENSE, USD_ACCOUNT, 1000, FOOD, {
      dateTime: Instant.now().minusSeconds(400 * 24 * 60 * 60),
    }),
  ]);
}
