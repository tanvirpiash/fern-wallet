/**
 * Characterization of the transaction search (ported from `SearchViewModel.search`) on an in-memory database with the
 * real app runtime (`AllTrnsAct` + `TrnsWithDateDivsAct` through `runLegacy`).
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as settings from '@ivy/features/settings/data/settings';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { TransactionType, type Transaction } from '@ivy/features/transactions/data/transactions';
import { normalizeQuery, searchTransactions } from './searchTransactions';

const tx = (id: string, day: string, overrides: Partial<Transaction>): Transaction => ({
  accountId: 'acc1',
  type: TransactionType.EXPENSE,
  amount: 1,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: Instant.parse(`${day}T10:00:00Z`),
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: null,
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id,
  ...overrides,
});

const trnIds = (history: readonly TransactionHistoryItem[]) =>
  history.flatMap((it) => (it._tag === 'Transaction' ? [(it as LegacyTransaction).id] : []));

const search = (query: string) => searchTransactions(normalizeQuery(query), 'USD');

describe('searchTransactions', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 'settings',
    });
    await accounts.save({
      name: 'Cash',
      currency: 'USD',
      color: 0,
      icon: null,
      orderNum: 0,
      includeInBalance: true,
      isSynced: false,
      isDeleted: false,
      id: 'acc1',
    });
    await transactions.saveMany([
      tx('coffee', '2024-03-02', { title: 'Morning Coffee' }),
      tx('lunch', '2024-03-01', { title: 'Lunch', description: 'coffee and cake' }),
      tx('rent', '2024-02-01', { title: 'Rent' }),
      tx('blank', '2024-01-01', {}),
      tx('gone', '2024-03-03', { title: 'Coffee beans', isDeleted: true }),
    ]);
  });

  afterAll(() => closeInMemoryDatabase());

  it('normalizes like Kotlin: lower case, trimmed', () => {
    expect(normalizeQuery('  CoFFee ')).toBe('coffee');
  });

  it('matches title or description, case-insensitive, newest first with date dividers', async () => {
    const history = await search(' COFFEE');
    expect(trnIds(history)).toEqual(['coffee', 'lunch']);
    expect(history.map((it) => it._tag)).toEqual([
      'TransactionHistoryDateDivider',
      'Transaction',
      'TransactionHistoryDateDivider',
      'Transaction',
    ]);
  });

  it('a blank query lists every transaction with a title or description', async () => {
    expect(trnIds(await search(''))).toEqual(['coffee', 'lunch', 'rent']);
  });

  it('no match', async () => {
    expect(await search('xyz')).toEqual([]);
  });
});
