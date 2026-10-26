/**
 * Title suggestions (Kotlin `SmartTitleSuggestionsLogic`, except that stored spellings of one shown title count
 * together: "lunch" and "lunch " are both "Lunch").
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { transaction } from '../../../../../test/featureFixtures';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../../test/db/inMemoryDb';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { suggestTitles } from './titleSuggestions';

const A = 'acc-a';
const B = 'acc-b';
const C = 'cat-c';
const D = 'cat-d';
const at = (n: number) => Instant.ofEpochSecond(1_600_000_000 + n * 60);
const trn = (title: string | null, accountId: string, categoryId: string | null, n: number) =>
  transaction(TransactionType.EXPENSE, accountId, 1, categoryId, { title, dateTime: at(n) });

describe('suggestTitles', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await transactions.saveMany([
      trn('lunch', A, C, 1),
      trn('lunch ', A, C, 2),
      trn('Lunch box', A, C, 3),
      trn('dinner', A, C, 4),
      trn('dinner', A, C, 5),
      trn('coffee', A, C, 6),
      trn('taxi ride', A, null, 7),
      trn('   ', A, C, 8),
      trn(null, A, C, 9),
      { ...trn('deleted', A, C, 10), isDeleted: true },
      ...Array.from({ length: 10 }, (_, i) => trn(`a${i}`, B, D, 20 + i)),
      trn('zzz', B, null, 40),
    ]);
  });

  afterAll(() => closeInMemoryDatabase());

  it('title match first, then category titles, then account titles; most used first, words capitalized', async () => {
    expect(await suggestTitles('lu', C, A)).toEqual(['Lunch', 'Lunch Box', 'Dinner', 'Coffee', 'Taxi Ride']);
  });

  it('never suggests the typed title itself', async () => {
    expect(await suggestTitles('Lunch', null, null)).toEqual(['Lunch Box']);
  });

  it('category only: most used first ("lunch" + "lunch " = 2 uses), newest first among equally used', async () => {
    expect(await suggestTitles(null, C, null)).toEqual(['Dinner', 'Lunch', 'Coffee', 'Lunch Box']);
    expect(await suggestTitles('', C, null)).toEqual(['Dinner', 'Lunch', 'Coffee', 'Lunch Box']);
  });

  it('account titles only while there are fewer than 10 suggestions', async () => {
    const byCategory = await suggestTitles(null, D, B);
    expect(byCategory).toHaveLength(10);
    expect(byCategory).not.toContain('Zzz');
    expect(await suggestTitles(null, null, B)).toContain('Zzz');
  });

  it('nothing to go on → nothing', async () => {
    expect(await suggestTitles(null, null, null)).toEqual([]);
    expect(await suggestTitles('nomatch', null, null)).toEqual([]);
  });
});
