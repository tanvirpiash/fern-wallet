/**
 * CSV import tests: sample exports (`test/resources/csv`), a fresh wallet (in-memory database + app runtime) and a
 * normalized dump of what an import stored (ids replaced by names, so two runs compare).
 *
 * Imports convert dates with the device zone and "now"; `useFixedClock` pins both (zone UTC+6, 2026-10-20), so the
 * expected values hold on every machine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ZoneId, ZoneOffset } from '@js-joda/core';
import { vi } from 'vitest';
import { queryAll } from '@ivy/core/db/database';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { saveMany as saveAccounts } from '@ivy/features/accounts/data/accounts';
import { saveMany as saveCategories } from '@ivy/features/categories/data/categories';
import { save as saveSettings, Theme } from '@ivy/features/settings/data/settings';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { inMemoryIvyRoomDatabase } from './room/InMemoryRoom';

export const CSV_RESOURCES = path.resolve(import.meta.dirname, 'resources/csv');

export function readCsvResource(name: string): string {
  return fs.readFileSync(path.join(CSV_RESOURCES, name), 'utf8');
}

/** Device zone UTC+6 (no DST) and "now" = 2026-10-20T00:00Z. Undo with `vi.useRealTimers(); vi.restoreAllMocks()`. */
export function useFixedClock(): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-20T00:00:00Z'));
  vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(ZoneOffset.ofHours(6));
}

export const EXISTING_ACCOUNT = '0a000000-0000-0000-0000-00000000000a';
export const EXISTING_CATEGORY = '0c000000-0000-0000-0000-00000000000c';

/** Base currency USD, an account "Cash" (USD) and a category "Food". */
export async function freshWallet(): Promise<void> {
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
  await saveAccounts([
    {
      name: 'Cash',
      currency: 'USD',
      color: -16711936,
      icon: 'cash',
      orderNum: 0,
      includeInBalance: true,
      isSynced: false,
      isDeleted: false,
      id: EXISTING_ACCOUNT,
    },
  ]);
  await saveCategories([
    {
      name: 'Food',
      color: -65536,
      icon: 'groceries',
      orderNum: 0,
      isSynced: false,
      isDeleted: false,
      id: EXISTING_CATEGORY,
    },
  ]);
}

type Row = Record<string, unknown>;

/** Every stored account, category and transaction, ids replaced by names (rows in a stable order). */
export async function dumpWallet(): Promise<Row> {
  const accounts = await queryAll<Row>('SELECT * FROM accounts');
  const categories = await queryAll<Row>('SELECT * FROM categories');
  const transactions = await queryAll<Row>('SELECT * FROM transactions');
  const accountName = new Map(accounts.map((it) => [it.id, it.name]));
  const categoryName = new Map(categories.map((it) => [it.id, it.name]));
  const withoutId = ({ id: _id, ...rest }: Row): Row => rest;
  const byJson = (a: Row, b: Row): number => JSON.stringify(a).localeCompare(JSON.stringify(b));
  return {
    accounts: accounts.map(withoutId).sort(byJson),
    categories: categories.map(withoutId).sort(byJson),
    transactions: transactions
      .map(({ id: _id, accountId, toAccountId, categoryId, ...rest }) => ({
        ...rest,
        account: accountName.get(accountId) ?? accountId,
        toAccount: toAccountId == null ? null : (accountName.get(toAccountId) ?? toAccountId),
        category: categoryId == null ? null : (categoryName.get(categoryId) ?? categoryId),
      }))
      .sort(byJson),
  };
}

/** The CSV screen's rows: every row parsed, values trimmed. */
export function trimmedRows(rows: readonly (readonly string[])[]): { values: string[] }[] {
  return rows.map((values) => ({ values: values.map((it) => it.trim()) }));
}
